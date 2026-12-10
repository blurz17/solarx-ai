using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Auth;

public sealed record LoginCommand(
    string? Email,
    string? Password,
    bool RememberMe,
    string? DeviceLabel = null,
    string? Ip = null);

public sealed record AuthSessionResult(
    string AccessToken,
    int ExpiresIn,
    string RefreshToken,
    AuthUserSummary User);

public sealed class LoginHandler(
    IUserRepository users,
    IWorkspaceRepository workspaces,
    IRefreshTokenRepository refreshTokens,
    IPasswordHasher passwordHasher,
    IAccessTokenIssuer accessTokenIssuer,
    IClock clock,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<AuthSessionResult>> HandleAsync(
        LoginCommand command,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = EmailNormalizer.Normalize(command.Email ?? string.Empty);
        var user = await users.FindByNormalizedEmailAsync(normalizedEmail, cancellationToken);

        if (user is null || !user.IsActive)
        {
            return InvalidCredentials();
        }

        var now = clock.UtcNow;
        if (user.IsLockedOut(now))
        {
            return InvalidCredentials();
        }

        if (!passwordHasher.Verify(user, command.Password ?? string.Empty))
        {
            user.RegisterFailedLogin(now);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            return InvalidCredentials();
        }

        var membership = await workspaces.FindFirstMembershipAsync(user.Id, cancellationToken);
        if (membership is null)
        {
            return InvalidCredentials();
        }

        user.RegisterSuccessfulLogin(now);

        var pair = RefreshTokenGenerator.Create();
        var refreshToken = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            TokenHash = pair.TokenHash,
            IssuedAt = now,
            ExpiresAt = now + RefreshTokenLifetime.For(command.RememberMe),
            DeviceLabel = Truncate(command.DeviceLabel, 200),
            Ip = Truncate(command.Ip, 64),
        };

        await refreshTokens.AddAsync(refreshToken, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        var role = membership.Role.ToString().ToLowerInvariant();
        var accessToken = accessTokenIssuer.Issue(user, refreshToken.Id, membership.WorkspaceId, role);

        var summary = new AuthUserSummary(
            user.Id,
            user.EmailDisplay,
            user.DisplayName,
            membership.WorkspaceId,
            [role]);

        return Result<AuthSessionResult>.Ok(
            new AuthSessionResult(accessToken.Token, accessToken.ExpiresInSeconds, pair.Token, summary));
    }

    private static Result<AuthSessionResult> InvalidCredentials() =>
        Result<AuthSessionResult>.Fail(
            new Error("invalid_credentials", "The email or password is incorrect."));

    private static string? Truncate(string? value, int maxLength) =>
        string.IsNullOrWhiteSpace(value)
            ? null
            : value.Length <= maxLength ? value : value[..maxLength];
}
