using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Analytics;
using SolarX.Application.Common;

namespace SolarX.Api.Controllers;

/// <summary>
/// Dashboard analytics endpoints (Phase 4). All endpoints are workspace-scoped:
/// the workspace id is resolved from the authenticated user, never trusted from
/// the client.
/// </summary>
[Authorize]
[Route("api/v2/analytics")]
public sealed class AnalyticsController(GetKpisHandler getKpisHandler) : ApiControllerBase
{
    private const int MaxRangeDays = 366;

    [HttpGet("kpis")]
    [ProducesResponseType(typeof(AnalyticsKpisResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetKpis(
        string? from,
        string? to,
        string? plantId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        DateOnly fromDate;
        DateOnly toDate;
        try
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            fromDate = string.IsNullOrWhiteSpace(from) ? today.AddDays(-29) : DateOnly.Parse(from);
            toDate = string.IsNullOrWhiteSpace(to) ? today : DateOnly.Parse(to);
        }
        catch
        {
            return FromError(Error.BadRequest("from and to must be valid dates (yyyy-MM-dd)."));
        }

        if (fromDate > toDate)
        {
            return FromError(Error.BadRequest("from must not be after to."));
        }

        if ((toDate.DayNumber - fromDate.DayNumber) > MaxRangeDays)
        {
            return FromError(Error.BadRequest("The date range must not exceed 366 days."));
        }

        var result = await getKpisHandler.HandleAsync(
            new GetKpisQuery(userId, fromDate, toDate, plantId), cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        var kpis = result.Value;
        return Ok(new AnalyticsKpisResponse(
            kpis.TotalPanels,
            kpis.AverageSoilingRatio,
            kpis.PanelsRequiringCleaning,
            kpis.FleetPerformanceRatio,
            kpis.EnergyLostKwh,
            kpis.LastUpdated.UtcDateTime.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'"),
            new AnalyticsKpisDeltasResponse(
                kpis.Deltas.AverageSoilingRatio,
                kpis.Deltas.PanelsRequiringCleaning,
                kpis.Deltas.PeriodDays)));
    }
}
