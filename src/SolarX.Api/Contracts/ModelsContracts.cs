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

/// <summary>
/// GET /api/v2/workspaces/current/model and PUT /api/v2/workspaces/current/model (P6-01).
/// </summary>
public sealed record WorkspaceModelResponse(
    string ActiveModelId,
    bool Configured,
    string? UpdatedAt);

public sealed record SetWorkspaceModelRequest(string? ModelId);

/// <summary>
/// GET /api/v2/workspaces/current/evaluation (P6-03).
/// </summary>
public sealed record WorkspaceEvaluationResponse(
    string ActiveModelId,
    WorkspaceEvaluationDatasetResponse? Dataset,
    WorkspaceEvaluationMetricsResponse? Metrics,
    IReadOnlyList<EvaluationBenchmarkResponse> Benchmarks,
    IReadOnlyList<FeatureImportanceResponse> FeatureImportances);

public sealed record WorkspaceEvaluationDatasetResponse(
    string DatasetId,
    int Rows,
    string From,
    string To);

public sealed record WorkspaceEvaluationMetricsResponse(
    double? Mae,
    double? Rmse,
    double? R2,
    double? Mape,
    int Samples);

public sealed record EvaluationBenchmarkResponse(
    string Algorithm,
    string Name,
    bool IsWinner,
    bool IsActive,
    double TestMae,
    double TestR2);

