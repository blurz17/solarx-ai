using SolarX.Domain.Weather;

namespace SolarX.Application.Abstractions;

public sealed record AiInferenceRequest(
    string Algorithm,
    bool IncludeAll,
    IReadOnlyList<EngineeredFeatures> Rows);

/// <summary>
/// Predictions are keyed by the Python algorithm name (e.g. "Gradient Boosting").
/// </summary>
public sealed record AiInferenceResult(
    IReadOnlyList<double> Predictions,
    IReadOnlyDictionary<string, IReadOnlyList<double>> AllAlgorithms);

public interface IAiInferenceClient
{
    Task<AiInferenceResult> InferAsync(AiInferenceRequest request, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> GetLoadedAlgorithmsAsync(CancellationToken cancellationToken = default);
}
