using System.Text.Json;
using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Prediction;
using SolarX.Domain.Weather;

namespace SolarX.Application.Predictions;

public sealed record PredictPowerQuery(
    WeatherFeatures Weather,
    string? Algorithm,
    int InverterCount,
    Guid? UserId = null,
    Guid? WorkspaceId = null);

public sealed class PredictPowerHandler(
    IAiInferenceClient inferenceClient,
    IPredictionRepository predictionRepository,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<PredictionResult>> HandleAsync(
        PredictPowerQuery query,
        CancellationToken cancellationToken = default)
    {
        var requested = query.Algorithm;
        var algorithm = ModelCatalog.FindById(requested);
        if (algorithm is null)
        {
            if (!string.IsNullOrWhiteSpace(requested))
            {
                return Result<PredictionResult>.Fail(
                    Error.Validation("algorithm", $"Unknown algorithm '{requested}'."));
            }

            algorithm = ModelCatalog.Default;
        }

        var engineered = EngineeredFeatures.FromWeather(query.Weather);
        var inference = await inferenceClient.InferAsync(
            new AiInferenceRequest(algorithm.PythonKey, IncludeAll: true, [engineered]),
            cancellationToken);

        if (inference.AllAlgorithms.Count == 0)
        {
            return Result<PredictionResult>.Fail(Error.Upstream("The inference service returned no predictions."));
        }

        var chosenKey = inference.AllAlgorithms.ContainsKey(algorithm.PythonKey)
            ? algorithm.PythonKey
            : inference.AllAlgorithms.Keys.First();
        var chosenAlgorithm = ModelCatalog.FindByPythonKey(chosenKey) ?? algorithm;

        static double Normalize(double raw, double irradiation) =>
            irradiation <= 0.0 ? 0.0 : Math.Round(Math.Max(0.0, raw), 2);

        var models = new List<ModelPrediction>();
        double? chosenValue = null;

        foreach (var candidate in ModelCatalog.All)
        {
            if (!inference.AllAlgorithms.TryGetValue(candidate.PythonKey, out var values) || values.Count == 0)
            {
                continue;
            }

            var value = Normalize(values[0], query.Weather.Irradiation);
            if (string.Equals(candidate.PythonKey, chosenKey, StringComparison.OrdinalIgnoreCase))
            {
                chosenValue = value;
            }

            models.Add(new ModelPrediction(candidate.Id, candidate.DisplayName, value));
        }

        var perInverter = chosenValue ?? models[0].PerInverterKw;
        var derived = new DerivedFeatures(
            Math.Round(engineered.ModuleTemperature, 2),
            Math.Round(engineered.TempDiff, 2),
            Math.Round(engineered.HourSin, 4),
            Math.Round(engineered.HourCos, 4));

        var result = Result<PredictionResult>.Ok(new PredictionResult(
            chosenAlgorithm,
            perInverter,
            Math.Round(perInverter * query.InverterCount, 2),
            query.InverterCount,
            models,
            derived));

        await PersistAsync(query, result.Value, cancellationToken);
        return result;
    }

    private async Task PersistAsync(
        PredictPowerQuery query,
        PredictionResult result,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;

        var entity = new Domain.Predictions.Prediction
        {
            Id = Guid.NewGuid(),
            UserId = query.UserId,
            WorkspaceId = query.WorkspaceId,
            Algorithm = result.Algorithm.Id,
            RequestPayload = JsonSerializer.Serialize(
                new { query.Weather, query.Algorithm, query.InverterCount }),
            ResponsePayload = JsonSerializer.Serialize(result),
            CreatedAt = now,
        };

        await predictionRepository.AddAsync(entity, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
