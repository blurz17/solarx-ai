using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Common;
using SolarX.Application.Recommendations;

namespace SolarX.Api.Controllers;

/// <summary>
/// Cleaning recommendations (Phase 5). All endpoints are scoped to the caller's
/// current workspace, the same way the datasets and analytics endpoints are.
/// </summary>
[Authorize]
[Route("api/v2/recommendations")]
public sealed class RecommendationsController(
    GetCleaningRecommendationsHandler getCleaningRecommendationsHandler,
    AcknowledgeCleaningHandler acknowledgeCleaningHandler,
    GetCleaningHistoryHandler getCleaningHistoryHandler) : ApiControllerBase
{
    [HttpGet("cleaning")]
    [ProducesResponseType(typeof(CleaningRecommendationsResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetCleaningRecommendations(
        string? plantId,
        int? limit,
        string? band,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var result = await getCleaningRecommendationsHandler.HandleAsync(
            new GetCleaningRecommendationsQuery(userId, plantId, limit ?? 50, band), cancellationToken);
        return result.IsSuccess
            ? Ok(new CleaningRecommendationsResponse(
                result.Value.GeneratedAt,
                new CleaningRecommendationsSummaryResponse(
                    result.Value.Summary.Urgent,
                    result.Value.Summary.Soon,
                    result.Value.Summary.Monitor,
                    result.Value.Summary.Ok,
                    result.Value.Summary.TotalRecoverableKwh),
                result.Value.Items.Select(i => new CleaningRecommendationResponse(
                    i.PanelId.ToString(),
                    i.InverterKey,
                    i.PlantName,
                    i.SoilingRatio,
                    i.LossPercent,
                    i.Trend,
                    i.Priority,
                    i.Band,
                    i.Reason,
                    i.RecoverableKwh,
                    i.EstimatedSaving,
                    i.Currency,
                    i.LastCleanedAt?.ToString("yyyy-MM-dd"),
                    i.Confidence)).ToList()))
            : FromError(result.Error!);
    }

    [HttpPost("cleaning/{panelId}/acknowledge")]
    [ProducesResponseType(typeof(AcknowledgeCleaningResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> AcknowledgeCleaning(
        string panelId,
        [FromBody] AcknowledgeCleaningRequest request,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (!Guid.TryParse(panelId, out var panelGuid))
        {
            return FromError(new Error("validation_failed", "Invalid panel id."));
        }

        DateOnly cleanedAt;
        try
        {
            cleanedAt = string.IsNullOrWhiteSpace(request?.CleanedAt)
                ? DateOnly.FromDateTime(DateTime.UtcNow)
                : DateOnly.Parse(request.CleanedAt);
        }
        catch
        {
            return FromError(Error.BadRequest("cleanedAt must be a valid date (yyyy-MM-dd)."));
        }

        if (request?.Note is { } note && note.Length > 500)
        {
            return FromError(Error.Validation("note", "Note must be 500 characters or fewer."));
        }

        var result = await acknowledgeCleaningHandler.HandleAsync(
            new AcknowledgeCleaningCommand(userId, panelGuid, cleanedAt, request?.Note), cancellationToken);
        return result.IsSuccess
            ? Ok(new AcknowledgeCleaningResponse(
                result.Value.PanelId.ToString(),
                result.Value.LastCleanedAt.ToString("yyyy-MM-dd")))
            : FromError(result.Error!);
    }

    [HttpGet("cleaning/history")]
    [ProducesResponseType(typeof(CleaningHistoryResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetCleaningHistory(
        string? panelId,
        int? page,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        Guid? parsedPanelId = null;
        if (!string.IsNullOrWhiteSpace(panelId))
        {
            if (!Guid.TryParse(panelId, out var panelGuid))
            {
                return FromError(new Error("validation_failed", "Invalid panel id."));
            }
            parsedPanelId = panelGuid;
        }

        var result = await getCleaningHistoryHandler.HandleAsync(
            new GetCleaningHistoryQuery(userId, parsedPanelId, page ?? 1), cancellationToken);
        return result.IsSuccess
            ? Ok(new CleaningHistoryResponse(
                result.Value.Items.Select(i => new CleaningHistoryItemResponse(
                    i.PanelId.ToString(),
                    i.CleanedAt.ToString("yyyy-MM-dd"),
                    i.Note,
                    i.By,
                    i.SoilingRatioBefore)).ToList()))
            : FromError(result.Error!);
    }
}
