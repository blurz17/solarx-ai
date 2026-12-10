using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Auth;

public sealed record ResetPasswordCommand(
    string? Email,
    string? NewPassword,
    string? ConfirmPassword);

/// <summary>
/// The Forgot password flow in one anonymous call by explicit product decision:
/// there is no proof of ownership, no token and no email. A successful reset
/// revokes every active session and clears any lockout.
/// </summary>
public sealed class ResetPasswordHandler(
    IUserRepository users,
    IRefreshTokenRepository refreshTokens,
    IPasswordHasher passwordHasher,
    IClock clock,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<bool>> HandleAsync(
        ResetPasswordCommand command,
        CancellationToken cancellationToken = default)
    {
        var user = await users.FindByNormalizedEmailAsync(
            EmailNormalizer.Normalize(command.Email ?? string.Empty),
            cancellationToken);

        if (user is null)
        {
            return Result<bool>.Fail(
                new Error("not_found", "No account exists with that email."));
        }

        var now = clock.UtcNow;

        user.PasswordHash = passwordHasher.Hash(user, command.NewPassword ?? string.Empty);
        user.FailedLoginCount = 0;
        user.LockedUntil = null;

        var active = await refreshTokens.ListActiveByUserAsync(user.Id, now, cancellationToken);
        foreach (var session in active)
        {
            session.RevokedAt = now;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);

        return Result<bool>.Ok(true);
    }
}
