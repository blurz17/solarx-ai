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
