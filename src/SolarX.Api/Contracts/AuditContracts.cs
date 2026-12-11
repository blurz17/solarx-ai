namespace SolarX.Api.Contracts;

public sealed record FleetSummaryResponse(
    int ActiveReadings,
    int InverterCount,
    double AverageActualKw,
    double AverageExpectedKw,
    double AverageLossKw,
    double FleetPerformanceRatio,
    int DaytimeOutageReadings,
    int HealthyInverters,
    int WarningInverters,
    int CriticalInverters);

public sealed record InverterAuditResponse(
    string PlantId,
    string SourceKey,
    int Readings,
    double ActualKw,
    double ExpectedKw,
    double LossKw,
    double PerformanceRatio,
    int OutageCount,
    string Status,
    string StatusLabel,
    string Recommendation);

public sealed record DailyTrendResponse(
    string Date,
    double ActualKw,
    double ExpectedKw,
    double LossKw,
    double PerformanceRatio);

public sealed record AuditResponse(
    string Algorithm,
    IReadOnlyList<string> AvailablePlants,
    FleetSummaryResponse Summary,
    IReadOnlyList<InverterAuditResponse> Inverters,
    IReadOnlyList<DailyTrendResponse> DailyTrend);
