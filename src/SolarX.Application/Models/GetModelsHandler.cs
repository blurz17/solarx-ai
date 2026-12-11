using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Models;
using SolarX.Domain.Prediction;

namespace SolarX.Application.Models;

public sealed record ModelMetadata(
    string DefaultAlgorithm,
    string Target,
    IReadOnlyList<Algorithm> Algorithms,
    IReadOnlyList<string> LoadedAlgorithms,
    IReadOnlyList<BenchmarkMetrics> Benchmarks,
    IReadOnlyList<FeatureImportance> FeatureImportances);

public sealed class GetModelsHandler(IAiInferenceClient inferenceClient)
{
    public async Task<Result<ModelMetadata>> HandleAsync(CancellationToken cancellationToken = default)
    {
        var loaded = await inferenceClient.GetLoadedAlgorithmsAsync(cancellationToken);

        return Result<ModelMetadata>.Ok(new ModelMetadata(
            ModelCatalog.DefaultAlgorithmId,
            ModelRegistry.Target,
            ModelCatalog.All,
            loaded,
            ModelRegistry.Benchmarks,
            ModelRegistry.FeatureImportances));
    }
}
