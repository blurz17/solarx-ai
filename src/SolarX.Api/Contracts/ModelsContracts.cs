namespace SolarX.Api.Contracts;

public sealed record AlgorithmResponse(
    string Id,
    string Name,
    string PythonName,
    bool IsDefault,
    bool IsLoaded);

public sealed record BenchmarkResponse(
    string Algorithm,
    string Name,
    bool IsWinner,
    double TrainMae,
    double ValMae,
    double TestMae,
    double TrainRmse,
    double ValRmse,
    double TestRmse,
    double TrainR2,
    double ValR2,
    double TestR2,
    string Notes);

public sealed record FeatureImportanceResponse(
    string Feature,
    string Label,
    double Importance);

public sealed record ModelsResponse(
    string DefaultAlgorithm,
    string Target,
    int TotalModels,
    IReadOnlyList<string> LoadedAlgorithms,
    IReadOnlyList<AlgorithmResponse> Algorithms,
    IReadOnlyList<string> Features,
    IReadOnlyList<BenchmarkResponse> Benchmarks,
    IReadOnlyList<FeatureImportanceResponse> FeatureImportances);

public sealed record HealthResponse(
    string Status,
    string Version,
    bool ModelsLoaded,
    string DefaultAlgorithm,
    IReadOnlyList<string> AlgorithmsAvailable);
