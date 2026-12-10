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
    GetDatasetHandler getDatasetHandler,
    GetDatasetPreviewHandler previewHandler,
    ProcessDatasetHandler processDatasetHandler,
    ListDatasetsHandler listDatasetsHandler,
    DeleteDatasetHandler deleteDatasetHandler,
    ReprocessDatasetHandler reprocessDatasetHandler,
    GetDatasetAuditHandler getDatasetAuditHandler,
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

        if (Request.ContentLength.HasValue && Request.ContentLength.Value > MaxUploadBytes)
        {
            return FromError(new Error("payload_too_large", "The CSV file must be 20 MB or smaller."));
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

    [HttpGet("{datasetId}")]
    [ProducesResponseType(typeof(DatasetDetailResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Get(
        string datasetId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (!Guid.TryParse(datasetId, out var datasetGuid))
        {
            return FromError(new Error("validation_failed", "Invalid dataset id."));
        }

        var result = await getDatasetHandler.HandleAsync(
            new GetDatasetQuery(datasetGuid, userId),
            cancellationToken);

        return result.IsSuccess
            ? Ok(MapToDetailResponse(result.Value))
            : FromError(result.Error!);
    }

    private static DatasetDetailResponse MapToDetailResponse(DatasetDetail d) =>
        new(
            d.Id.ToString(),
            d.Status,
            d.Progress,
            d.Name,
            d.ByteSize,
            d.CreatedAt.ToString("o"),
            new DatasetCountsResponse(d.RowCount, d.RowsAccepted, d.RowsRejected),
            d.Checks.Select(c => new DatasetCheckResponse(
                c.Code,
                c.Severity,
                c.Message,
                c.FixHint,
                c.AffectedRows,
                c.SampleRows))
                .ToList(),
            d.ErrorMessage);

    [HttpGet("{datasetId}/preview")]
    [ProducesResponseType(typeof(DatasetPreviewResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Preview(
        string datasetId,
        [FromQuery] int rows = 20,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (!Guid.TryParse(datasetId, out var datasetGuid))
        {
            return FromError(new Error("validation_failed", "Invalid dataset id."));
        }

        var result = await previewHandler.HandleAsync(
            new GetDatasetPreviewQuery(datasetGuid, userId, rows),
            cancellationToken);

        return result.IsSuccess
            ? Ok(new DatasetPreviewResponse(result.Value.Columns, result.Value.Rows))
            : FromError(result.Error!);
    }

    [HttpPost("{datasetId}/process")]
    [ProducesResponseType(typeof(DatasetProcessResponse), StatusCodes.Status202Accepted)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Process(
        string datasetId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (!Guid.TryParse(datasetId, out var datasetGuid))
        {
            return FromError(new Error("validation_failed", "Invalid dataset id."));
        }

        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(userId, cancellationToken);
        if (workspaceId is null)
        {
            return FromError(new Error("not_found", "Workspace not found for the current user."));
        }

        var result = await processDatasetHandler.HandleAsync(
            new ProcessDatasetCommand(datasetGuid, userId, workspaceId.Value),
            cancellationToken);

        return result.IsSuccess
            ? Accepted(new DatasetProcessResponse(result.Value.DatasetId, result.Value.Status))
            : FromError(result.Error!);
    }

    [HttpGet]
    [ProducesResponseType(typeof(DatasetListResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(userId, cancellationToken);
        if (workspaceId is null)
        {
            return FromError(new Error("not_found", "Workspace not found for the current user."));
        }

        var result = await listDatasetsHandler.HandleAsync(
            new ListDatasetsQuery(userId, page, pageSize),
            cancellationToken);

        return result.IsSuccess
            ? Ok(new DatasetListResponse(result.Value.Items.Select(d => new DatasetSummaryResponse(
                d.Id.ToString(),
                d.OriginalFilename,
                d.Status,
                d.CreatedAt.ToString("o"),
                d.ProcessedAt?.ToString("o"))).ToList(), result.Value.TotalCount))
            : FromError(result.Error!);
    }

    [HttpDelete("{datasetId}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Delete(
        string datasetId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (!Guid.TryParse(datasetId, out var datasetGuid))
        {
            return FromError(new Error("validation_failed", "Invalid dataset id."));
        }

        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(userId, cancellationToken);
        if (workspaceId is null)
        {
            return FromError(new Error("not_found", "Workspace not found for the current user."));
        }

        var result = await deleteDatasetHandler.HandleAsync(
            new DeleteDatasetCommand(datasetGuid, userId, workspaceId.Value),
            cancellationToken);

        return result.IsSuccess
            ? NoContent()
            : FromError(result.Error!);
    }

    [HttpPost("{datasetId}/reprocess")]
    [ProducesResponseType(typeof(DatasetProcessResponse), StatusCodes.Status202Accepted)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Reprocess(
        string datasetId,
        [FromBody] ReprocessDatasetRequest request,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (!Guid.TryParse(datasetId, out var datasetGuid))
        {
            return FromError(new Error("validation_failed", "Invalid dataset id."));
        }

        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(userId, cancellationToken);
        if (workspaceId is null)
        {
            return FromError(new Error("not_found", "Workspace not found for the current user."));
        }

        var result = await reprocessDatasetHandler.HandleAsync(
            new ReprocessDatasetCommand(datasetGuid, userId, workspaceId.Value, request.Algorithm),
            cancellationToken);

        return result.IsSuccess
            ? Accepted(new DatasetProcessResponse(result.Value.DatasetId, result.Value.Status))
            : FromError(result.Error!);
    }

    [HttpGet("{datasetId}/audit")]
    [ProducesResponseType(typeof(AuditResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetAudit(
        string datasetId,
        [FromQuery] string? algorithm,
        [FromQuery] string? plantId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (!Guid.TryParse(datasetId, out var datasetGuid))
        {
            return FromError(new Error("validation_failed", "Invalid dataset id."));
        }

        var result = await getDatasetAuditHandler.HandleAsync(
            new GetDatasetAuditQuery(userId, datasetGuid, algorithm, plantId),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Value.ToResponse())
            : FromError(result.Error!);
    }
}
