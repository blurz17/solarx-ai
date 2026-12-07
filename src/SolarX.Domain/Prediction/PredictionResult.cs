namespace SolarX.Domain.Prediction;

public sealed record DerivedFeatures(
    double ModuleTemperature,
    double TempDiff,
    double HourSin,
    double HourCos);

public sealed record ModelPrediction(
    string Algorithm,
    string Name,
    double PerInverterKw);

public sealed record PredictionResult(
    Algorithm Algorithm,
    double PerInverterKw,
    double StationTotalKw,
    int InverterCount,
    IReadOnlyList<ModelPrediction> Models,
    DerivedFeatures Derived);
