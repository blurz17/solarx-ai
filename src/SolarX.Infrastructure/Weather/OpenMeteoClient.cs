using System.Globalization;
using System.Text.Json;
using SolarX.Application.Abstractions;
using SolarX.Domain.Forecasting;

namespace SolarX.Infrastructure.Weather;

/// <summary>
/// Fetches hourly weather from Open-Meteo. If the provider is unreachable or
/// returns malformed data, a deterministic clear-sky forecast is used instead.
/// </summary>
public sealed class OpenMeteoClient(HttpClient httpClient, IClock clock) : IForecastWeatherClient
{
    public const string SourceName = "open-meteo";

    public async Task<ForecastWeather> GetForecastAsync(
        double latitude,
        double longitude,
        int days,
        CancellationToken cancellationToken = default)
    {
        days = Math.Clamp(days, 1, 7);

        try
        {
            var url = string.Format(
                CultureInfo.InvariantCulture,
                "v1/forecast?latitude={0}&longitude={1}" +
                "&hourly=temperature_2m,relative_humidity_2m,cloud_cover,wind_speed_10m,shortwave_radiation" +
                "&forecast_days={2}&timezone=auto",
                latitude,
                longitude,
                days + 1);

            using var response = await httpClient.GetAsync(url, cancellationToken);
            response.EnsureSuccessStatusCode();

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

            var root = document.RootElement;
            var timezone = root.TryGetProperty("timezone", out var timezoneElement)
                ? timezoneElement.GetString() ?? "Local"
                : "Local";

            if (!root.TryGetProperty("hourly", out var hourly))
            {
                return ClearSkyFallback.Generate(clock.NowLocal, days);
            }

            var times = ReadTimes(hourly, "time");
            var temperatures = ReadDoubles(hourly, "temperature_2m");
            var humidities = ReadDoubles(hourly, "relative_humidity_2m");
            var clouds = ReadDoubles(hourly, "cloud_cover");
            var winds = ReadDoubles(hourly, "wind_speed_10m");
            var radiation = ReadDoubles(hourly, "shortwave_radiation");

            var count = new[] { times.Count, temperatures.Count, humidities.Count, clouds.Count, winds.Count, radiation.Count }
                .Min();

            if (count == 0)
            {
                return ClearSkyFallback.Generate(clock.NowLocal, days);
            }

            var allPoints = new List<ForecastWeatherPoint>(count);
            for (var i = 0; i < count; i++)
            {
                allPoints.Add(new ForecastWeatherPoint(
                    times[i],
                    radiation[i],
                    temperatures[i],
                    humidities[i],
                    clouds[i],
                    winds[i]));
            }

            var uniqueDates = allPoints.Select(p => p.Time.Date).Distinct().OrderBy(d => d).ToList();
            var selectedDates = uniqueDates.Count > 1
                ? uniqueDates.Skip(1).Take(days).ToList()
                : uniqueDates.Take(days).ToList();

            var selected = allPoints
                .Where(p => selectedDates.Contains(p.Time.Date))
                .ToList();

            return new ForecastWeather(SourceName, timezone, selected);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return ClearSkyFallback.Generate(clock.NowLocal, days);
        }
    }

    private static List<DateTime> ReadTimes(JsonElement hourly, string name)
    {
        var result = new List<DateTime>();
        if (!hourly.TryGetProperty(name, out var array) || array.ValueKind != JsonValueKind.Array)
        {
            return result;
        }

        foreach (var item in array.EnumerateArray())
        {
            if (item.ValueKind == JsonValueKind.String
                && DateTime.TryParse(item.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.AllowWhiteSpaces, out var time))
            {
                result.Add(time);
            }
            else
            {
                result.Add(default);
            }
        }

        return result;
    }

    private static List<double> ReadDoubles(JsonElement hourly, string name)
    {
        var result = new List<double>();
        if (!hourly.TryGetProperty(name, out var array) || array.ValueKind != JsonValueKind.Array)
        {
            return result;
        }

        foreach (var item in array.EnumerateArray())
        {
            result.Add(item.ValueKind == JsonValueKind.Number && item.TryGetDouble(out var value)
                ? value
                : 0.0);
        }

        return result;
    }
}
