using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Auth;

public sealed record ChangePasswordCommand(
    Guid UserId,
    string? CurrentPassword,
    string? NewPassword,
    string? ConfirmPassword);

/// <summary>
/// Change the signed-in user's password. An empty body is a no-op (204), matching
/// the design "leave these fields empty to keep your current password". When a
/// current password is supplied it is verified against the database; a wrong
/// current password returns `invalid_current_password`. On success the new
/// password is hashed and every other session is revoked.
/// </summary>
public sealed class ChangePasswordHandler(
    IUserRepository users,
    IRefreshTokenRepository refreshTokens,
    IPasswordHasher passwordHasher,
    IClock clock,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<bool>> HandleAsync(
        ChangePasswordCommand command,
        CancellationToken cancellationToken = default)
    {
        var now = clock.UtcNow;

        // Empty body: keep the current password, no-op.
        if (string.IsNullOrWhiteSpace(command.CurrentPassword) &&
            string.IsNullOrWhiteSpace(command.NewPassword) &&
            string.IsNullOrWhiteSpace(command.ConfirmPassword))
        {
            return Result<bool>.Ok(true);
        }

        var user = await users.FindByIdAsync(command.UserId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Result<bool>.Fail(
                new Error("unauthorized", "A valid access token is required."));
        }

        if (string.IsNullOrWhiteSpace(command.CurrentPassword) ||
            !passwordHasher.Verify(user, command.CurrentPassword))
        {
            return Result<bool>.Fail(
                new Error("invalid_current_password", "The current password is incorrect."));
        }

        foreach (var error in PasswordPolicy.Validate(command.NewPassword))
        {
            return Result<bool>.Fail(new Error("validation_failed", error));
        }

        if (command.NewPassword != command.ConfirmPassword)
        {
            return Result<bool>.Fail(
                new Error("validation_failed", "Passwords do not match."));
        }

        user.PasswordHash = passwordHasher.Hash(user, command.NewPassword);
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
