using SolarX.Application.Abstractions;

namespace SolarX.Application.Auth;

public sealed record LogoutCommand(string? RefreshToken, bool All);

/// <summary>
/// Logout is idempotent: an unknown or already-revoked token still answers 204 so
/// the client can always discard its session. With <c>all</c> set, every active
/// session of the token's owner is revoked.
/// </summary>
public sealed class LogoutHandler(
    IRefreshTokenRepository refreshTokens,
    IClock clock,
    IUnitOfWork unitOfWork)
{
    public async Task HandleAsync(LogoutCommand command, CancellationToken cancellationToken = default)
    {
        var presented = command.RefreshToken?.Trim();
        if (string.IsNullOrEmpty(presented))
        {
            return;
        }

        var token = await refreshTokens.FindByTokenHashAsync(
            RefreshTokenGenerator.Hash(presented),
            cancellationToken);

        if (token is null)
        {
            return;
        }

        var now = clock.UtcNow;

        if (command.All)
        {
            var active = await refreshTokens.ListActiveByUserAsync(token.UserId, now, cancellationToken);
            foreach (var session in active)
            {
                session.RevokedAt = now;
            }
        }
        else if (token.RevokedAt is null)
        {
            token.RevokedAt = now;
        }
        else
        {
            return;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
