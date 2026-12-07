namespace SolarX.Domain.Loss;

public sealed record LossAssessment(
    double ActualKw,
    double ExpectedKw,
    double LossKw,
    double LossPercent,
    double PerformanceRatio,
    LossStatus Status,
    string Diagnosis,
    string Recommendation);
