using System.Net.Http.Json;
using System.Text.Json;
using SolarX.Application.Abstractions;
using SolarX.Domain.Weather;

namespace SolarX.Infrastructure.Ai;

public sealed class PythonAiInferenceClient(HttpClient httpClient) : IAiInferenceClient
{
    private const int ChunkSize = 5_000;
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<AiInferenceResult> InferAsync(
        AiInferenceRequest request,
        CancellationToken cancellationToken = default)
    {
        var predictions = new List<double>();
        var allAlgorithms = new Dictionary<string, List<double>>(StringComparer.OrdinalIgnoreCase);

        foreach (var chunk in request.Rows.Chunk(ChunkSize))
        {
            var payload = new InternalInferRequest(
                request.Algorithm,
                request.IncludeAll,
                chunk.Select(row => row.ToRow()).ToList());

            using var response = await httpClient.PostAsJsonAsync(
                "internal/infer", payload, JsonOptions, cancellationToken);
            response.EnsureSuccessStatusCode();

            var body = await response.Content.ReadFromJsonAsync<InternalInferResponse>(
                JsonOptions, cancellationToken)
                ?? throw new InvalidOperationException("The inference service returned an empty response.");

            predictions.AddRange(body.Predictions);

            foreach (var (algorithm, values) in body.AllAlgorithms)
            {
                if (!allAlgorithms.TryGetValue(algorithm, out var existing))
                {
                    existing = [];
                    allAlgorithms[algorithm] = existing;
                }

                existing.AddRange(values);
            }
        }

        var readOnly = allAlgorithms.ToDictionary(
            pair => pair.Key,
            pair => (IReadOnlyList<double>)pair.Value,
            StringComparer.OrdinalIgnoreCase);

        return new AiInferenceResult(predictions, readOnly);
    }

    public async Task<IReadOnlyList<string>> GetLoadedAlgorithmsAsync(
        CancellationToken cancellationToken = default)
    {
        using var response = await httpClient.GetAsync("internal/models", cancellationToken);
        response.EnsureSuccessStatusCode();

        var body = await response.Content.ReadFromJsonAsync<InternalModelsResponse>(
            JsonOptions, cancellationToken);

        return body?.Algorithms ?? [];
    }

    private sealed record InternalInferRequest(
        string Algorithm,
        bool IncludeAll,
        IReadOnlyList<IReadOnlyDictionary<string, double>> Rows);

    private sealed record InternalInferResponse(
        IReadOnlyList<double> Predictions,
        IReadOnlyDictionary<string, IReadOnlyList<double>> AllAlgorithms);

    private sealed record InternalModelsResponse(IReadOnlyList<string> Algorithms);
}
