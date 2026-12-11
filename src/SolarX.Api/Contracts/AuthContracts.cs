using SolarX.Application.Auth;

namespace SolarX.Api.Contracts;

public sealed record RegisterRequest(
    string? Email,
    string? Password,
    string? DisplayName);

public sealed record LoginRequest(
    string? Email,
    string? Password,
    bool RememberMe);

public sealed record RefreshRequest(string? RefreshToken);

public sealed record LogoutRequest(string? RefreshToken);

public sealed record ResetPasswordRequest(
    string? Email,
    string? NewPassword,
    string? ConfirmPassword);

public sealed record ChangePasswordRequest(
    string? CurrentPassword,
    string? NewPassword,
    string? ConfirmPassword);

public sealed record AuthUserResponse(
    Guid UserId,
    string Email,
    string DisplayName,
    Guid WorkspaceId,
    IReadOnlyList<string> Roles);

public sealed record AuthSessionResponse(
    string AccessToken,
    int ExpiresIn,
    string RefreshToken,
    AuthUserResponse User);

public static class AuthContractMappings
{
    public static AuthUserResponse ToResponse(this AuthUserSummary summary) =>
        new(
            summary.UserId,
            summary.Email,
            summary.DisplayName,
            summary.WorkspaceId,
            summary.Roles);

    public static AuthSessionResponse ToResponse(this AuthSessionResult session) =>
        new(
            session.AccessToken,
            session.ExpiresIn,
            session.RefreshToken,
            session.User.ToResponse());
}
