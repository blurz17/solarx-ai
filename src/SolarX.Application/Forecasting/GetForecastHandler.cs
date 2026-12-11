using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Forecasting;
using SolarX.Domain.Prediction;
using SolarX.Domain.Weather;

namespace SolarX.Application.Forecasting;

public sealed record GetForecastQuery(
    double Latitude,
    double Longitude,
    int Days,
    int InverterCount,
    string? Algorithm);

public sealed class GetForecastHandler(
    IForecastWeatherClient weatherClient,
    IAiInferenceClient inferenceClient)
{
    public async Task<Result<ForecastResult>> HandleAsync(
        GetForecastQuery query,
        CancellationToken cancellationToken = default)
    {
        var algorithm = ModelCatalog.FindById(query.Algorithm);
        if (algorithm is null)
        {
            if (!string.IsNullOrWhiteSpace(query.Algorithm))
            {
                return Result<ForecastResult>.Fail(
                    Error.Validation("algorithm", $"Unknown algorithm '{query.Algorithm}'."));
            }

            algorithm = ModelCatalog.Default;
        }

        var weather = await weatherClient.GetForecastAsync(
            query.Latitude,
            query.Longitude,
            query.Days,
            cancellationToken);

        if (weather.Points.Count == 0)
        {
            return Result<ForecastResult>.Fail(
                Error.Upstream("The weather provider returned no forecast hours."));
        }

        var features = weather.Points
            .Select(p => EngineeredFeatures.FromRaw(
                p.Irradiation,
                p.AmbientTemperatureC,
                p.AmbientTemperatureC + 0.025 * p.ShortwaveRadiationWm2,
                p.RelativeHumidity,
                p.CloudCover,
                p.WindSpeed,
                p.Time.Hour))
            .ToList();

        var inference = await inferenceClient.InferAsync(
            new AiInferenceRequest(algorithm.PythonKey, IncludeAll: false, features),
            cancellationToken);

        if (inference.Predictions.Count != weather.Points.Count)
        {
            return Result<ForecastResult>.Fail(
                Error.Upstream("The inference service returned an unexpected number of predictions."));
        }

        var rows = new List<ForecastRow>(weather.Points.Count);
        for (var i = 0; i < weather.Points.Count; i++)
        {
            var point = weather.Points[i];
            var perInverter = point.Irradiation >= 0.05
                ? Math.Max(0.0, inference.Predictions[i])
                : 0.0;
            rows.Add(new ForecastRow(point, perInverter, perInverter * query.InverterCount));
        }

        var hourly = rows
            .Select(r => new HourlyForecast(
                r.Point.Time.ToString("yyyy-MM-dd HH:mm"),
                r.Point.Time.ToString("yyyy-MM-dd"),
                r.Point.Time.Hour,
                Math.Round(r.Point.Irradiation, 3),
                Math.Round(r.Point.ShortwaveRadiationWm2, 1),
                Math.Round(r.Point.AmbientTemperatureC, 1),
                Math.Round(r.Point.CloudCover, 0),
                Math.Round(r.Point.RelativeHumidity, 0),
                Math.Round(r.Point.WindSpeed, 1),
                Math.Round(r.PerInverter, 2),
                Math.Round(r.StationTotal, 2)))
            .ToList();

        var daily = rows
            .GroupBy(r => r.Point.Time.ToString("yyyy-MM-dd"))
            .OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g =>
            {
                var items = g.ToList();
                var peak = items[0];
                foreach (var item in items)
                {
                    if (item.StationTotal > peak.StationTotal)
                    {
                        peak = item;
                    }
                }

                return new DailyForecast(
                    g.Key,
                    Math.Round(items.Max(r => r.StationTotal), 1),
                    Math.Round(items.Sum(r => r.StationTotal), 1),
                    $"{peak.Point.Time.Hour:00}:00",
                    Math.Round(items.Average(r => r.Point.CloudCover), 0),
                    Math.Round(items.Max(r => r.Point.AmbientTemperatureC), 1));
            })
            .ToList();

        return Result<ForecastResult>.Ok(new ForecastResult(
            weather.Source,
            weather.Timezone,
            query.Latitude,
            query.Longitude,
            query.InverterCount,
            algorithm,
            daily,
            hourly));
    }

    private sealed record ForecastRow(ForecastWeatherPoint Point, double PerInverter, double StationTotal);
}
