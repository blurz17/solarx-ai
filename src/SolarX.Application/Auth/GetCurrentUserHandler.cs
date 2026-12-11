using SolarX.Application.Abstractions;
using SolarX.Application.Common;

namespace SolarX.Application.Auth;

/// <summary>
/// Reads the signed-in user and their first workspace membership. The id comes
/// from the access token's <c>sub</c> claim, never from the request body.
/// </summary>
public sealed class GetCurrentUserHandler(
    IUserRepository users,
    IWorkspaceRepository workspaces)
{
    public async Task<Result<AuthUserSummary>> HandleAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var user = await users.FindByIdAsync(userId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Unauthorized();
        }

        var membership = await workspaces.FindFirstMembershipAsync(userId, cancellationToken);
        if (membership is null)
        {
            return Unauthorized();
        }

        var role = membership.Role.ToString().ToLowerInvariant();

        return Result<AuthUserSummary>.Ok(
            new AuthUserSummary(
                user.Id,
                user.EmailDisplay,
                user.DisplayName,
                membership.WorkspaceId,
                [role]));
    }

    private static Result<AuthUserSummary> Unauthorized() =>
        Result<AuthUserSummary>.Fail(
            new Error("unauthorized", "A valid access token is required."));
}
