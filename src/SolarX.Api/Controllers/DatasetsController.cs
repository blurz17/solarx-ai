using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Common;
using SolarX.Application.Datasets;
using SolarX.Application.Workspaces;

namespace SolarX.Api.Controllers;

/// <summary>
/// Dataset upload and management endpoints (Phase 3).
/// </summary>
[Authorize]
[Route("api/v2/datasets")]
public sealed class DatasetsController(
    UploadDatasetHandler uploadHandler,
    WorkspaceHandler workspaceHandler) : ApiControllerBase
{
    private const long MaxUploadBytes = 20L * 1024 * 1024; // 20 MB

    [HttpPost]
    [RequestSizeLimit(MaxUploadBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxUploadBytes)]
    [ProducesResponseType(typeof(DatasetUploadResponse), StatusCodes.Status202Accepted)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status413RequestEntityTooLarge)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status415UnsupportedMediaType)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Upload(
        [FromForm] IFormFile? file,
        [FromForm] string? plantId,
        [FromForm] string? algorithm,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (file is null || file.Length == 0)
        {
            ModelState.AddModelError("file", "A non-empty CSV file is required.");
            return ValidationProblem(ModelState);
        }

        if (!string.Equals(Path.GetExtension(file.FileName), ".csv",
                StringComparison.OrdinalIgnoreCase))
        {
            return FromError(new Error("unsupported_media_type", "Only .csv files are supported."));
        }

        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(userId, cancellationToken);
        if (workspaceId is null)
        {
            return FromError(new Error("not_found", "Workspace not found for the current user."));
        }

        Guid? parsedPlantId = null;
        if (!string.IsNullOrWhiteSpace(plantId))
        {
            if (!Guid.TryParse(plantId, out var plantGuid))
            {
                return FromError(new Error("validation_failed", "Invalid plant id."));
            }
            parsedPlantId = plantGuid;
        }

        await using var stream = file.OpenReadStream();
        var result = await uploadHandler.HandleAsync(
            new UploadDatasetCommand(stream, file.FileName, file.Length, parsedPlantId, algorithm,
                workspaceId.Value, userId),
            cancellationToken);

        return result.IsSuccess
            ? Accepted(new DatasetUploadResponse(result.Value.DatasetId, result.Value.Status))
            : FromError(result.Error!);
    }
}
