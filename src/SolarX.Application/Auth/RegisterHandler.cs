using Microsoft.Extensions.Logging;
using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Auth;

public sealed record RegisterCommand(string? Email, string? Password, string? DisplayName);

/// <summary>
/// The user summary every auth endpoint returns. Roles are lowercase on the wire
/// (<c>owner</c>), matching the workspace member role codes.
/// </summary>
public sealed record AuthUserSummary(
    Guid UserId,
    string Email,
    string DisplayName,
    Guid WorkspaceId,
    IReadOnlyList<string> Roles);

public sealed class RegisterHandler(
    IUserRepository users,
    IWorkspaceRepository workspaces,
    IDemoSeeder demoSeeder,
    IPasswordHasher passwordHasher,
    IClock clock,
    IUnitOfWork unitOfWork,
    ILogger<RegisterHandler> logger)
{
    public async Task<Result<AuthUserSummary>> HandleAsync(
        RegisterCommand command,
        CancellationToken cancellationToken = default)
    {
        var email = command.Email?.Trim() ?? string.Empty;
        var normalizedEmail = EmailNormalizer.Normalize(email);

        if (await users.ExistsByNormalizedEmailAsync(normalizedEmail, cancellationToken))
        {
            return Result<AuthUserSummary>.Fail(EmailTaken());
        }

        var now = clock.UtcNow;
        var providedDisplayName = string.IsNullOrWhiteSpace(command.DisplayName)
            ? null
            : command.DisplayName.Trim();

        var user = new User
        {
            Id = Guid.NewGuid(),
            EmailNormalized = normalizedEmail,
            EmailDisplay = email,
            DisplayName = providedDisplayName ?? LocalPart(email),
            CreatedAt = now,
            IsActive = true,
        };
        user.PasswordHash = passwordHasher.Hash(user, command.Password ?? string.Empty);

        var workspace = new Workspace
        {
            Id = Guid.NewGuid(),
            Name = providedDisplayName is null ? "Personal workspace" : $"{providedDisplayName}'s farm",
            Slug = CreateSlug(providedDisplayName ?? "personal workspace"),
            IsDemo = true,
            Plan = "demo",
            CreatedAt = now,
            CreatedByUserId = user.Id,
        };

        var member = new WorkspaceMember
        {
            WorkspaceId = workspace.Id,
            UserId = user.Id,
            Role = WorkspaceRole.Owner,
            JoinedAt = now,
        };

        await users.AddAsync(user, cancellationToken);
        await workspaces.AddAsync(workspace, cancellationToken);
        await workspaces.AddMemberAsync(member, cancellationToken);

        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (DuplicateEmailException)
        {
            return Result<AuthUserSummary>.Fail(EmailTaken());
        }

        // Seed the demo workspace with data from the bundled CSV (idempotent,
        // best effort: registration succeeds even if the demo data cannot be
        // loaded, e.g. missing CSV file).
        try
        {
            await demoSeeder.SeedAsync(workspace.Id, user.Id, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Demo dataset seeding failed for workspace {WorkspaceId}; registration continues with an empty workspace.", workspace.Id);
        }

        var summary = new AuthUserSummary(
            user.Id,
            user.EmailDisplay,
            user.DisplayName,
            workspace.Id,
            ["owner"]);

        return Result<AuthUserSummary>.Ok(summary);
    }

    private static Error EmailTaken() =>
        new("email_taken", "An account with this email already exists.");

    private static string LocalPart(string email)
    {
        var at = email.IndexOf('@');
        var local = at > 0 ? email[..at] : email;
        return local.Length <= 120 ? local : local[..120];
    }

    private static string CreateSlug(string name)
    {
        var characters = name.ToLowerInvariant()
            .Select(character => char.IsLetterOrDigit(character) ? character : '-')
            .ToArray();

        var slug = new string(characters).Trim('-');
        while (slug.Contains("--", StringComparison.Ordinal))
        {
            slug = slug.Replace("--", "-", StringComparison.Ordinal);
        }

        if (slug.Length == 0)
        {
            slug = "workspace";
        }

        if (slug.Length > 100)
        {
            slug = slug[..100].Trim('-');
        }

        return $"{slug}-{Guid.NewGuid().ToString("N")[..8]}";
    }
}
