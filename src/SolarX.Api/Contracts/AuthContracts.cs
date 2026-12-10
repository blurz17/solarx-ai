using SolarX.Application.Auth;

namespace SolarX.Api.Contracts;

public sealed record RegisterRequest(
    string? Email,
    string? Password,
    string? DisplayName);

public sealed record AuthUserResponse(
    Guid UserId,
    string Email,
    string DisplayName,
    Guid WorkspaceId,
    IReadOnlyList<string> Roles);

public static class AuthContractMappings
{
    public static AuthUserResponse ToResponse(this AuthUserSummary summary) =>
        new(
            summary.UserId,
            summary.Email,
            summary.DisplayName,
            summary.WorkspaceId,
            summary.Roles);
}
