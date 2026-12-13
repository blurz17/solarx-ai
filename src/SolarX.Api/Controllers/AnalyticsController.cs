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
public sealed class AnalyticsController(
    GetKpisHandler getKpisHandler,
    GetProcessedDatasetDateRangeHandler getProcessedDatasetDateRangeHandler,
    GetSoilingTrendHandler getSoilingTrendHandler,
    GetDistributionHandler getDistributionHandler,
    GetQuartilesHandler getQuartilesHandler,
    GetCorrelationHandler getCorrelationHandler,
    GetScatterHandler getScatterHandler) : ApiControllerBase
{
    private const int MaxRangeDays = 36600;

    [HttpGet("processed-dataset-date-range")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetProcessedDatasetDateRange(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var result = await getProcessedDatasetDateRangeHandler.HandleAsync(userId, cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return Ok(new
        {
            from = result.Value.From?.ToString("yyyy-MM-dd"),
            to = result.Value.To?.ToString("yyyy-MM-dd"),
        });
    }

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
            return FromError(Error.BadRequest("The date range must not exceed 100 years."));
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

    [HttpGet("soiling-trend")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetSoilingTrend(
        string? from,
        string? to,
        string? granularity,
        string? panelId,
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
            return FromError(Error.BadRequest("The date range must not exceed 100 years."));
        }

        var result = await getSoilingTrendHandler.HandleAsync(
            new GetSoilingTrendQuery(userId, fromDate, toDate, granularity ?? "day", panelId, plantId),
            cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        var trend = result.Value;
        return Ok(new
        {
            granularity = trend.Granularity,
            points = trend.Points.Select(p => new
            {
                date = p.Date.ToString("yyyy-MM-dd"),
                averageSoilingRatio = p.AverageSoilingRatio,
                p90SoilingRatio = p.P90SoilingRatio,
                panelsRequiringCleaning = p.PanelsRequiringCleaning,
                confidence = p.Confidence,
            }),
        });
    }

    [HttpGet("distribution")]
    [ProducesResponseType(typeof(AnalyticsDistributionResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetDistribution(
        string? from,
        string? to,
        string feature,
        int? bins,
        string? plantId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (string.IsNullOrWhiteSpace(feature))
        {
            return FromError(Error.BadRequest("feature is required."));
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
            return FromError(Error.BadRequest("The date range must not exceed 100 years."));
        }

        var result = await getDistributionHandler.HandleAsync(
            new GetDistributionQuery(userId, fromDate, toDate, feature, bins ?? 20, plantId),
            cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        var distribution = result.Value;
        return Ok(new AnalyticsDistributionResponse(
            distribution.Feature,
            distribution.Unit,
            distribution.Bins.Select(b => new AnalyticsBinResponse(b.From, b.To, b.Count)).ToList(),
            new AnalyticsStatsResponse(
                distribution.Stats.Min,
                distribution.Stats.Max,
                distribution.Stats.Mean,
                distribution.Stats.Median,
                distribution.Stats.Count)));
    }

    [HttpGet("quartiles")]
    [ProducesResponseType(typeof(AnalyticsQuartilesResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetQuartiles(
        string? from,
        string? to,
        string features,
        string? plantId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (string.IsNullOrWhiteSpace(features))
        {
            return FromError(Error.BadRequest("features is required."));
        }

        var requestedFeatures = features
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(f => f.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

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
            return FromError(Error.BadRequest("The date range must not exceed 100 years."));
        }

        var result = await getQuartilesHandler.HandleAsync(
            new GetQuartilesQuery(userId, fromDate, toDate, requestedFeatures, plantId),
            cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return Ok(new AnalyticsQuartilesResponse(
            result.Value.Select(q => new AnalyticsQuartileSeriesResponse(
                q.Feature,
                q.Min,
                q.WhiskerMin,
                q.Q1,
                q.Median,
                q.Q3,
                q.WhiskerMax,
                q.Max,
                q.Outliers)).ToList()));
    }

    [HttpGet("correlation")]
    [ProducesResponseType(typeof(AnalyticsCorrelationResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetCorrelation(
        string? from,
        string? to,
        string features,
        string? plantId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (string.IsNullOrWhiteSpace(features))
        {
            return FromError(Error.BadRequest("features is required."));
        }

        var requestedFeatures = features
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(f => f.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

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
            return FromError(Error.BadRequest("The date range must not exceed 100 years."));
        }

        var result = await getCorrelationHandler.HandleAsync(
            new GetCorrelationQuery(userId, fromDate, toDate, requestedFeatures, plantId),
            cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return Ok(new AnalyticsCorrelationResponse(result.Value.Features, result.Value.Matrix));
    }

    [HttpGet("scatter")]
    [ProducesResponseType(typeof(AnalyticsScatterResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetScatter(
        string? from,
        string? to,
        string x,
        string y,
        int? maxPoints,
        string? plantId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (string.IsNullOrWhiteSpace(x) || string.IsNullOrWhiteSpace(y))
        {
            return FromError(Error.BadRequest("x and y are required."));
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
            return FromError(Error.BadRequest("The date range must not exceed 100 years."));
        }

        var result = await getScatterHandler.HandleAsync(
            new GetScatterQuery(userId, fromDate, toDate, x, y, maxPoints ?? 1000, plantId),
            cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        var scatter = result.Value;
        return Ok(new AnalyticsScatterResponse(
            scatter.X,
            scatter.Y,
            scatter.TotalPoints,
            scatter.Sampled,
            scatter.Points.Select(p => new AnalyticsScatterPointResponse(p.X, p.Y, p.PanelId, p.Timestamp)).ToList()));
    }
}
