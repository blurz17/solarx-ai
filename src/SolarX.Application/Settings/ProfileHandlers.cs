using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Settings;

/// <summary>
/// Query for the signed-in user's profile (P6-04). The profile is per-user but
/// the endpoint requires the caller to belong to a workspace, the same way the
/// datasets and analytics endpoints are scoped to the current workspace.
/// </summary>
public sealed record GetProfileQuery(Guid UserId);

public sealed record ProfileDto(
    string? DisplayName,
    string Email,
    string? Timezone,
    string? Locale);

public sealed class GetProfileHandler(
    IUserRepository users,
    IUserSettingRepository userSettings,
    IWorkspaceRepository workspaces)
{
    public async Task<Result<ProfileDto>> HandleAsync(
        GetProfileQuery query,
        CancellationToken cancellationToken = default)
    {
        var user = await users.FindByIdAsync(query.UserId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Result<ProfileDto>.Fail(
                new Error("unauthorized", "A valid access token is required."));
        }

        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        if (membership is null)
        {
            return Result<ProfileDto>.Fail(
                Error.NotFound("Workspace not found for the current user."));
        }

        var timezone = await userSettings.FindByUserAndKeyAsync(query.UserId, "timezone", cancellationToken);
        var locale = await userSettings.FindByUserAndKeyAsync(query.UserId, "locale", cancellationToken);

        return Result<ProfileDto>.Ok(new ProfileDto(
            user.DisplayName,
            user.EmailDisplay,
            timezone?.SettingValue,
            locale?.SettingValue));
    }
}

/// <summary>
/// Command for updating the signed-in user's profile (P6-04). Email uniqueness is
/// checked against other accounts; there is no verification step (D4).
/// </summary>
public sealed record UpdateProfileCommand(
    Guid UserId,
    string? DisplayName,
    string? Email,
    string? Timezone,
    string? Locale);

public sealed class UpdateProfileHandler(
    IUserRepository users,
    IUserSettingRepository userSettings,
    IWorkspaceRepository workspaces,
    IClock clock,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<ProfileDto>> HandleAsync(
        UpdateProfileCommand command,
        CancellationToken cancellationToken = default)
    {
        var user = await users.FindByIdAsync(command.UserId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Result<ProfileDto>.Fail(
                new Error("unauthorized", "A valid access token is required."));
        }

        var membership = await workspaces.FindFirstMembershipAsync(command.UserId, cancellationToken);
        if (membership is null)
        {
            return Result<ProfileDto>.Fail(
                Error.NotFound("Workspace not found for the current user."));
        }

        if (!string.IsNullOrWhiteSpace(command.Email))
        {
            var normalizedEmail = EmailNormalizer.Normalize(command.Email);
            var normalizedCurrent = EmailNormalizer.Normalize(user.EmailDisplay);
            if (!string.Equals(normalizedEmail, normalizedCurrent, StringComparison.Ordinal)
                && await users.ExistsByNormalizedEmailAsync(normalizedEmail, cancellationToken))
            {
                return Result<ProfileDto>.Fail(
                    new Error("email_taken", "An account with this email already exists."));
            }

            user.EmailDisplay = command.Email.Trim();
            user.EmailNormalized = normalizedEmail;
        }

        if (!string.IsNullOrWhiteSpace(command.DisplayName))
        {
            user.DisplayName = command.DisplayName.Trim();
        }

        if (!string.IsNullOrWhiteSpace(command.Timezone))
        {
            await userSettings.AddOrUpdateAsync(
                new UserSetting
                {
                    Id = Guid.NewGuid(),
                    UserId = command.UserId,
                    SettingKey = "timezone",
                    SettingValue = command.Timezone.Trim(),
                    UpdatedAt = clock.UtcNow,
                    CreatedAt = clock.UtcNow,
                },
                cancellationToken);
        }

        if (!string.IsNullOrWhiteSpace(command.Locale))
        {
            await userSettings.AddOrUpdateAsync(
                new UserSetting
                {
                    Id = Guid.NewGuid(),
                    UserId = command.UserId,
                    SettingKey = "locale",
                    SettingValue = command.Locale.Trim(),
                    UpdatedAt = clock.UtcNow,
                    CreatedAt = clock.UtcNow,
                },
                cancellationToken);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);

        var timezone = await userSettings.FindByUserAndKeyAsync(command.UserId, "timezone", cancellationToken);
        var locale = await userSettings.FindByUserAndKeyAsync(command.UserId, "locale", cancellationToken);

        return Result<ProfileDto>.Ok(new ProfileDto(
            user.DisplayName,
            user.EmailDisplay,
            timezone?.SettingValue,
            locale?.SettingValue));
    }
}
