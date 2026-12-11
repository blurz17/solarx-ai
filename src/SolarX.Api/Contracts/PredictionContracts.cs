namespace SolarX.Api.Contracts;

public sealed record PredictionRequest(
    WeatherRequest? Weather,
    string? Algorithm,
    int InverterCount);

public sealed record ModelPredictionResponse(
    string Algorithm,
    string Name,
    double PerInverterKw);

public sealed record DerivedFeaturesResponse(
    double ModuleTemperature,
    double TempDiff,
    double HourSin,
    double HourCos);

public sealed record PredictionResponse(
    string Algorithm,
    double PerInverterKw,
    double StationTotalKw,
    int InverterCount,
    IReadOnlyList<ModelPredictionResponse> Models,
    DerivedFeaturesResponse Derived);

public sealed record LossAssessmentRequest(
    double ActualAcPowerKw,
    WeatherRequest? Weather,
    string? Algorithm);

public sealed record LossAssessmentResponse(
    string Algorithm,
    double ActualKw,
    double ExpectedKw,
    double LossKw,
    double LossPercent,
    double PerformanceRatio,
    string Status,
    string StatusLabel,
    string Diagnosis,
    string Recommendation);
