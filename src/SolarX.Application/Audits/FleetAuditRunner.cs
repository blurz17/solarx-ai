using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Audit;
using SolarX.Domain.Loss;
using SolarX.Domain.Prediction;
using SolarX.Domain.Weather;

namespace SolarX.Application.Audits;

/// <summary>
/// Shared fleet audit engine used by both the bundled demo dataset and uploaded CSVs.
/// </summary>
public sealed class FleetAuditRunner(IAiInferenceClient inferenceClient)
{
    public async Task<Result<FleetAudit>> RunAsync(
        IReadOnlyList<AuditReading> readings,
        string? algorithmId,
        string? plantId,
        CancellationToken cancellationToken = default)
    {
        var algorithm = ModelCatalog.FindById(algorithmId);
        if (algorithm is null)
        {
            if (!string.IsNullOrWhiteSpace(algorithmId))
            {
                return Result<FleetAudit>.Fail(
                    Error.Validation("algorithm", $"Unknown algorithm '{algorithmId}'."));
            }

            algorithm = ModelCatalog.Default;
        }

        var filtered = string.IsNullOrWhiteSpace(plantId)
            ? readings
            : readings.Where(r => string.Equals(r.PlantId, plantId, StringComparison.Ordinal)).ToList();

        // The legacy audit reports the plants present in the (already filtered)
        // dataset, so a plant filter narrows this list to the selected plant.
        var availablePlants = filtered
            .Select(r => r.PlantId)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(p => p, StringComparer.Ordinal)
            .ToList();

        var active = filtered
            .Where(r => r.Irradiation >= LossPolicy.StandbyIrradiationThreshold)
            .ToList();

        if (active.Count == 0)
        {
            return Result<FleetAudit>.Fail(
                Error.BadRequest("No active daylight rows (IRRADIATION >= 0.05) found in dataset."));
        }

        var features = active
            .Select(r => EngineeredFeatures.FromRaw(
                r.Irradiation,
                r.AmbientTemperature,
                r.ModuleTemperature,
                r.RelativeHumidity,
                r.CloudCover,
                r.WindSpeed,
                r.Time.Hour))
            .ToList();

        var inference = await inferenceClient.InferAsync(
            new AiInferenceRequest(algorithm.PythonKey, IncludeAll: false, features),
            cancellationToken);

        if (inference.Predictions.Count != active.Count)
        {
            return Result<FleetAudit>.Fail(
                Error.Upstream("The inference service returned an unexpected number of predictions."));
        }

        var rows = new List<AuditRow>(active.Count);
        for (var i = 0; i < active.Count; i++)
        {
            var reading = active[i];
            var expected = Math.Max(1.0, inference.Predictions[i]);
            rows.Add(new AuditRow(reading, expected, expected - reading.AcPower, reading.AcPower / expected));
        }

        var inverters = new List<InverterAudit>();
        var healthy = 0;
        var warning = 0;
        var critical = 0;

        foreach (var group in rows.GroupBy(r => (r.Reading.PlantId, r.Reading.SourceKey)))
        {
            var items = group.ToList();
            var performanceRatio = items.Average(r => r.PerformanceRatio);
            var outageCount = items.Count(r => r.Reading.AcPower <= 1.0);
            var status = InverterHealthPolicy.Classify(performanceRatio, outageCount);

            switch (status)
            {
                case InverterStatus.Critical:
                    critical++;
                    break;
                case InverterStatus.Warning:
                    warning++;
                    break;
                default:
                    healthy++;
                    break;
            }

            inverters.Add(new InverterAudit(
                group.Key.PlantId,
                group.Key.SourceKey,
                items.Count,
                Math.Round(items.Average(r => r.Reading.AcPower), 2),
                Math.Round(items.Average(r => r.Expected), 2),
                Math.Round(items.Average(r => r.Loss), 2),
                Math.Round(performanceRatio, 3),
                outageCount,
                status,
                InverterHealthPolicy.RecommendationFor(status)));
        }

        inverters = inverters.OrderByDescending(i => i.LossKw).ToList();

        var dailyTrend = rows
            .GroupBy(r => r.Reading.Time.ToString("yyyy-MM-dd"))
            .OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new DailyTrendPoint(
                g.Key,
                Math.Round(g.Average(r => r.Reading.AcPower), 1),
                Math.Round(g.Average(r => r.Expected), 1),
                Math.Round(g.Average(r => r.Loss), 1),
                Math.Round(g.Average(r => r.PerformanceRatio), 3)))
            .ToList();

        var summary = new FleetSummary(
            rows.Count,
            inverters.Count,
            Math.Round(rows.Average(r => r.Reading.AcPower), 2),
            Math.Round(rows.Average(r => r.Expected), 2),
            Math.Round(rows.Average(r => r.Loss), 2),
            Math.Round(rows.Average(r => r.PerformanceRatio), 3),
            rows.Count(r => r.Reading.AcPower <= 1.0),
            healthy,
            warning,
            critical);

        return Result<FleetAudit>.Ok(new FleetAudit(
            algorithm,
            availablePlants,
            summary,
            inverters,
            dailyTrend));
    }

    private sealed record AuditRow(AuditReading Reading, double Expected, double Loss, double PerformanceRatio);
}
