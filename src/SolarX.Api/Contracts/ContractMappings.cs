using SolarX.Application.Loss;
using SolarX.Application.Models;
using SolarX.Domain.Audit;
using SolarX.Domain.Forecasting;
using SolarX.Domain.Loss;
using SolarX.Domain.Prediction;
using SolarX.Domain.Weather;

namespace SolarX.Api.Contracts;

public static class ContractMappings
{
    public static PredictionResponse ToResponse(this PredictionResult result) =>
        new(
            result.Algorithm.Id,
            result.PerInverterKw,
            result.StationTotalKw,
            result.InverterCount,
            result.Models
                .Select(m => new ModelPredictionResponse(m.Algorithm, m.Name, m.PerInverterKw))
                .ToList(),
            new DerivedFeaturesResponse(
                result.Derived.ModuleTemperature,
                result.Derived.TempDiff,
                result.Derived.HourSin,
                result.Derived.HourCos));

    public static LossAssessmentResponse ToResponse(this LossResult result) =>
        new(
            result.Algorithm.Id,
            result.Assessment.ActualKw,
            result.Assessment.ExpectedKw,
            result.Assessment.LossKw,
            result.Assessment.LossPercent,
            result.Assessment.PerformanceRatio,
            result.Assessment.Status.ToCode(),
            result.Assessment.Status.ToLabel(),
            result.Assessment.Diagnosis,
            result.Assessment.Recommendation);

    public static AuditResponse ToResponse(this FleetAudit audit) =>
        new(
            audit.Algorithm.Id,
            audit.AvailablePlants,
            new FleetSummaryResponse(
                audit.Summary.ActiveReadings,
                audit.Summary.InverterCount,
                audit.Summary.AverageActualKw,
                audit.Summary.AverageExpectedKw,
                audit.Summary.AverageLossKw,
                audit.Summary.FleetPerformanceRatio,
                audit.Summary.DaytimeOutageReadings,
                audit.Summary.HealthyInverters,
                audit.Summary.WarningInverters,
                audit.Summary.CriticalInverters),
            audit.Inverters
                .Select(i => new InverterAuditResponse(
                    i.PlantId,
                    i.SourceKey,
                    i.Readings,
                    i.ActualKw,
                    i.ExpectedKw,
                    i.LossKw,
                    i.PerformanceRatio,
                    i.OutageCount,
                    i.Status.ToCode(),
                    i.Status.ToLabel(),
                    i.Recommendation))
                .ToList(),
            audit.DailyTrend
                .Select(d => new DailyTrendResponse(
                    d.Date,
                    d.ActualKw,
                    d.ExpectedKw,
                    d.LossKw,
                    d.PerformanceRatio))
                .ToList());

    public static ForecastResponse ToResponse(this ForecastResult result) =>
        new(
            result.Source,
            result.Timezone,
            new ForecastLocationResponse(result.Latitude, result.Longitude),
            result.InverterCount,
            result.Algorithm.Id,
            result.Daily
                .Select(d => new DailyForecastResponse(
                    d.Date,
                    d.PeakStationKw,
                    d.TotalEnergyKwh,
                    d.PeakHour,
                    d.AverageCloudCover,
                    d.MaxTemperatureC))
                .ToList(),
            result.Hourly
                .Select(h => new HourlyForecastResponse(
                    h.Time,
                    h.Date,
                    h.Hour,
                    h.Irradiation,
                    h.ShortwaveRadiationWm2,
                    h.AmbientTemperatureC,
                    h.CloudCover,
                    h.Humidity,
                    h.WindSpeed,
                    h.PredictedPerInverterKw,
                    h.PredictedStationTotalKw))
                .ToList());

    public static ModelsResponse ToResponse(this ModelMetadata metadata) =>
        new(
            metadata.DefaultAlgorithm,
            metadata.Target,
            metadata.LoadedAlgorithms.Count,
            metadata.LoadedAlgorithms,
            metadata.Algorithms
                .Select(a => new AlgorithmResponse(
                    a.Id,
                    a.DisplayName,
                    a.PythonKey,
                    string.Equals(a.Id, metadata.DefaultAlgorithm, StringComparison.OrdinalIgnoreCase),
                    metadata.LoadedAlgorithms.Contains(a.PythonKey, StringComparer.OrdinalIgnoreCase)))
                .ToList(),
            ModelFeatureNames.All,
            metadata.Benchmarks
                .Select(b => new BenchmarkResponse(
                    b.Algorithm,
                    b.Name,
                    b.IsWinner,
                    b.TrainMae,
                    b.ValMae,
                    b.TestMae,
                    b.TrainRmse,
                    b.ValRmse,
                    b.TestRmse,
                    b.TrainR2,
                    b.ValR2,
                    b.TestR2,
                    b.Notes))
                .ToList(),
            metadata.FeatureImportances
                .Select(f => new FeatureImportanceResponse(f.Feature, f.Label, f.Importance))
                .ToList());
}
