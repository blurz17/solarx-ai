using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Common;
using SolarX.Application.Settings;

namespace SolarX.Api.Controllers;

/// <summary>
/// User profile settings (P6-04). Scoped to the caller's current workspace: a
/// profile is only meaningful for an authenticated user that belongs to a
/// workspace, the same way the datasets and analytics endpoints are scoped.
/// </summary>
[Authorize]
[Route("api/v2/settings")]
public sealed class SettingsController(
    GetProfileHandler getProfileHandler,
    UpdateProfileHandler updateProfileHandler) : ApiControllerBase
{
    [HttpGet("profile")]
    [ProducesResponseType(typeof(ProfileResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetProfile(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var result = await getProfileHandler.HandleAsync(new GetProfileQuery(userId), cancellationToken);
        return result.IsSuccess
            ? Ok(new ProfileResponse(
                result.Value.DisplayName,
                result.Value.Email,
                result.Value.Timezone,
                result.Value.Locale))
            : FromError(result.Error!);
    }

    [HttpPut("profile")]
    [ProducesResponseType(typeof(ProfileResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> UpdateProfile(
        [FromBody] UpdateProfileRequest request,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (await ValidateAsync(new UpdateProfileCommand(
                userId,
                request.DisplayName,
                request.Email,
                request.Timezone,
                request.Locale),
            cancellationToken) is { } invalid)
        {
            return invalid;
        }

        var result = await updateProfileHandler.HandleAsync(
            new UpdateProfileCommand(
                userId,
                request.DisplayName,
                request.Email,
                request.Timezone,
                request.Locale),
            cancellationToken);
        return result.IsSuccess
            ? Ok(new ProfileResponse(
                result.Value.DisplayName,
                result.Value.Email,
                result.Value.Timezone,
                result.Value.Locale))
            : FromError(result.Error!);
    }
}
