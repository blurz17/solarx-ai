using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Auth;

public sealed record RefreshSessionCommand(string? RefreshToken);

/// <summary>
/// Rotates a refresh session: the presented token is revoked and linked to its
/// replacement, and a fresh access token is issued. The replacement keeps the
/// original session lifetime, so a short "remember me off" session does not
/// silently turn into a long one.
/// </summary>
public sealed class RefreshSessionHandler(
    IUserRepository users,
    IWorkspaceRepository workspaces,
    IRefreshTokenRepository refreshTokens,
    IAccessTokenIssuer accessTokenIssuer,
    IClock clock,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<AuthSessionResult>> HandleAsync(
        RefreshSessionCommand command,
        CancellationToken cancellationToken = default)
    {
        var presented = command.RefreshToken?.Trim() ?? string.Empty;
        var hash = RefreshTokenGenerator.Hash(presented);
        var current = await refreshTokens.FindByTokenHashAsync(hash, cancellationToken);
        var now = clock.UtcNow;

        if (current is null || !current.IsActive(now))
        {
            return TokenExpired();
        }

        var user = await users.FindByIdAsync(current.UserId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return TokenExpired();
        }

        var membership = await workspaces.FindFirstMembershipAsync(user.Id, cancellationToken);
        if (membership is null)
        {
            return TokenExpired();
        }

        var pair = RefreshTokenGenerator.Create();
        var replacement = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            TokenHash = pair.TokenHash,
            IssuedAt = now,
            ExpiresAt = now + (current.ExpiresAt - current.IssuedAt),
            DeviceLabel = current.DeviceLabel,
            Ip = current.Ip,
        };

        current.RevokedAt = now;
        current.ReplacedById = replacement.Id;

        await refreshTokens.AddAsync(replacement, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        var role = membership.Role.ToString().ToLowerInvariant();
        var accessToken = accessTokenIssuer.Issue(user, replacement.Id, membership.WorkspaceId, role);

        var summary = new AuthUserSummary(
            user.Id,
            user.EmailDisplay,
            user.DisplayName,
            membership.WorkspaceId,
            [role]);

        return Result<AuthSessionResult>.Ok(
            new AuthSessionResult(accessToken.Token, accessToken.ExpiresInSeconds, pair.Token, summary));
    }

    private static Result<AuthSessionResult> TokenExpired() =>
        Result<AuthSessionResult>.Fail(
            new Error("token_expired", "The refresh token is expired or has been revoked. Sign in again."));
}
