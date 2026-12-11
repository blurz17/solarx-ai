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

/// <summary>
/// GET /api/v2/analytics/quartiles response (Phase 4, P4-06).
/// </summary>
public sealed record AnalyticsQuartilesResponse(
    IReadOnlyList<AnalyticsQuartileSeriesResponse> Series);

public sealed record AnalyticsQuartileSeriesResponse(
    string Feature,
    double Min,
    double WhiskerMin,
    double Q1,
    double Median,
    double Q3,
    double WhiskerMax,
    double Max,
    IReadOnlyList<double> Outliers);

/// <summary>
/// GET /api/v2/analytics/correlation response (Phase 4, P4-07).
/// </summary>
public sealed record AnalyticsCorrelationResponse(
    IReadOnlyList<string> Features,
    IReadOnlyList<IReadOnlyList<double>> Matrix);

/// <summary>
/// GET /api/v2/analytics/scatter response (Phase 4, P4-08).
/// </summary>
public sealed record AnalyticsScatterResponse(
    string X,
    string Y,
    int TotalPoints,
    bool Sampled,
    IReadOnlyList<AnalyticsScatterPointResponse> Points);

public sealed record AnalyticsScatterPointResponse(
    double X,
    double Y,
    string PanelId,
    string Timestamp);
