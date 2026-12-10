namespace SolarX.Api.Contracts;

/// <summary>
/// GET /api/v2/analytics/kpis response (Phase 4, P4-03).
/// </summary>
public sealed record AnalyticsKpisResponse(
    int TotalPanels,
    double AverageSoilingRatio,
    int PanelsRequiringCleaning,
    double FleetPerformanceRatio,
    double EnergyLostKwh,
    string LastUpdated,
    AnalyticsKpisDeltasResponse Deltas);

public sealed record AnalyticsKpisDeltasResponse(
    double AverageSoilingRatio,
    int PanelsRequiringCleaning,
    int PeriodDays);

/// <summary>
/// GET /api/v2/analytics/distribution response (Phase 4, P4-05).
/// </summary>
public sealed record AnalyticsDistributionResponse(
    string Feature,
    string Unit,
    IReadOnlyList<AnalyticsBinResponse> Bins,
    AnalyticsStatsResponse Stats);

public sealed record AnalyticsBinResponse(
    double From,
    double To,
    int Count);

public sealed record AnalyticsStatsResponse(
    double Min,
    double Max,
    double Mean,
    double Median,
    int Count);
