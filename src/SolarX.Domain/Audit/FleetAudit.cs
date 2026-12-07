using SolarX.Domain.Prediction;

namespace SolarX.Domain.Audit;

public sealed record InverterAudit(
    string PlantId,
    string SourceKey,
    int Readings,
    double ActualKw,
    double ExpectedKw,
    double LossKw,
    double PerformanceRatio,
    int OutageCount,
    InverterStatus Status,
    string Recommendation);

public sealed record FleetSummary(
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

public sealed record DailyTrendPoint(
    string Date,
    double ActualKw,
    double ExpectedKw,
    double LossKw,
    double PerformanceRatio);

public sealed record FleetAudit(
    Algorithm Algorithm,
    IReadOnlyList<string> AvailablePlants,
    FleetSummary Summary,
    IReadOnlyList<InverterAudit> Inverters,
    IReadOnlyList<DailyTrendPoint> DailyTrend);
