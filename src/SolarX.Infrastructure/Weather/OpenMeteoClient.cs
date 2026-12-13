using System.Globalization;
using System.Text.Json;
using SolarX.Application.Abstractions;
using SolarX.Domain.Forecasting;

namespace SolarX.Infrastructure.Weather;

/// <summary>
/// Fetches hourly weather from Open-Meteo, falling back to MET Norway live global
/// weather when Open-Meteo rate-limits shared cloud IPs (HTTP 429), and finally to
/// a deterministic clear-sky forecast if both live providers are unreachable.
/// </summary>
public sealed class OpenMeteoClient(HttpClient httpClient, IClock clock) : IForecastWeatherClient
{
    public const string SourceName = "open-meteo";
    public const string MetNorwaySourceName = "met-no";

    public async Task<ForecastWeather> GetForecastAsync(
        double latitude,
        double longitude,
        int days,
        CancellationToken cancellationToken = default)
    {
        days = Math.Clamp(days, 1, 7);

        var openMeteo = await TryGetOpenMeteoAsync(latitude, longitude, days, cancellationToken);
        if (openMeteo is not null)
        {
            return openMeteo;
        }

        var metNorway = await TryGetMetNorwayAsync(latitude, longitude, days, cancellationToken);
        if (metNorway is not null)
        {
            return metNorway;
        }

        return ClearSkyFallback.Generate(clock.NowLocal, days);
    }

    private async Task<ForecastWeather?> TryGetOpenMeteoAsync(
        double latitude,
        double longitude,
        int days,
        CancellationToken cancellationToken)
    {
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
            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

            var root = document.RootElement;
            var timezone = root.TryGetProperty("timezone", out var timezoneElement)
                ? timezoneElement.GetString() ?? "Local"
                : "Local";

            if (!root.TryGetProperty("hourly", out var hourly))
            {
                return null;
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
                return null;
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

            return selected.Count == 24 * selectedDates.Count
                ? new ForecastWeather(SourceName, timezone, selected)
                : null;
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }

    private async Task<ForecastWeather?> TryGetMetNorwayAsync(
        double latitude,
        double longitude,
        int days,
        CancellationToken cancellationToken)
    {
        try
        {
            var url = string.Format(
                CultureInfo.InvariantCulture,
                "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={0:0.####}&lon={1:0.####}",
                latitude,
                longitude);

            using var request = new HttpRequestMessage(HttpMethod.Get, url);
            request.Headers.UserAgent.ParseAdd("SolarX-AI/2.0 (https://github.com/blurz17/solarx-ai)");

            using var response = await httpClient.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

            if (!document.RootElement.TryGetProperty("properties", out var props)
                || !props.TryGetProperty("timeseries", out var series)
                || series.ValueKind != JsonValueKind.Array)
            {
                return null;
            }

            var offsetHours = Math.Clamp((int)Math.Round(longitude / 15.0), -12, 14);
            var offset = TimeSpan.FromHours(offsetHours);
            var tzLabel = offsetHours >= 0 ? $"UTC+{offsetHours:00}:00" : $"UTC{offsetHours:00}:00";

            var rawByLocalHour = new SortedDictionary<DateTime, (double Temp, double Hum, double Cloud, double WindKmh)>();

            foreach (var entry in series.EnumerateArray())
            {
                if (!entry.TryGetProperty("time", out var tEl)
                    || tEl.ValueKind != JsonValueKind.String
                    || !DateTimeOffset.TryParse(tEl.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var dto))
                {
                    continue;
                }

                if (!entry.TryGetProperty("data", out var dataEl)
                    || !dataEl.TryGetProperty("instant", out var instEl)
                    || !instEl.TryGetProperty("details", out var det))
                {
                    continue;
                }

                var localDt = dto.ToOffset(offset).DateTime;
                var alignedHour = new DateTime(localDt.Year, localDt.Month, localDt.Day, localDt.Hour, 0, 0);

                var temp = det.TryGetProperty("air_temperature", out var te) && te.TryGetDouble(out var tv) ? tv : 25.0;
                var hum = det.TryGetProperty("relative_humidity", out var he) && he.TryGetDouble(out var hv) ? hv : 50.0;
                var cld = det.TryGetProperty("cloud_area_fraction", out var ce) && ce.TryGetDouble(out var cv) ? cv : 20.0;
                var wndMs = det.TryGetProperty("wind_speed", out var we) && we.TryGetDouble(out var wv) ? wv : 3.0;

                rawByLocalHour[alignedHour] = (temp, hum, cld, Math.Round(wndMs * 3.6, 1));
            }

            if (rawByLocalHour.Count < 24)
            {
                return null;
            }

            var localToday = DateTimeOffset.UtcNow.ToOffset(offset).Date;
            var startDate = localToday.AddDays(1);
            var rawKeys = rawByLocalHour.Keys.ToList();

            var points = new List<ForecastWeatherPoint>(days * 24);
            for (var d = 0; d < days; d++)
            {
                var date = startDate.AddDays(d);
                for (var hr = 0; hr < 24; hr++)
                {
                    var target = date.AddHours(hr);
                    var (temp, hum, cld, wndKmh) = InterpolateMetSample(rawByLocalHour, rawKeys, target);
                    var shortwave = EstimateShortwaveRadiationWm2(latitude, target, cld);

                    points.Add(new ForecastWeatherPoint(
                        target,
                        shortwave,
                        Math.Round(temp, 1),
                        Math.Round(hum, 0),
                        Math.Round(cld, 0),
                        wndKmh));
                }
            }

            return new ForecastWeather(MetNorwaySourceName, tzLabel, points);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }

    private static (double Temp, double Hum, double Cloud, double WindKmh) InterpolateMetSample(
        SortedDictionary<DateTime, (double Temp, double Hum, double Cloud, double WindKmh)> map,
        List<DateTime> sortedKeys,
        DateTime target)
    {
        if (map.TryGetValue(target, out var exact))
        {
            return exact;
        }

        var idx = sortedKeys.BinarySearch(target);
        var nextIdx = ~idx;
        if (nextIdx <= 0)
        {
            return map[sortedKeys[0]];
        }

        if (nextIdx >= sortedKeys.Count)
        {
            return map[sortedKeys[^1]];
        }

        var prevTime = sortedKeys[nextIdx - 1];
        var nextTime = sortedKeys[nextIdx];
        var prev = map[prevTime];
        var next = map[nextTime];

        var span = (nextTime - prevTime).TotalHours;
        var ratio = span > 0 ? (target - prevTime).TotalHours / span : 0.0;

        return (
            prev.Temp + (next.Temp - prev.Temp) * ratio,
            prev.Hum + (next.Hum - prev.Hum) * ratio,
            prev.Cloud + (next.Cloud - prev.Cloud) * ratio,
            Math.Round(prev.WindKmh + (next.WindKmh - prev.WindKmh) * ratio, 1));
    }

    private static double EstimateShortwaveRadiationWm2(double latitudeDeg, DateTime localTime, double cloudPct)
    {
        var dayOfYear = localTime.DayOfYear;
        var latRad = latitudeDeg * Math.PI / 180.0;

        // Solar declination (Cooper's equation)
        var declRad = 23.45 * Math.PI / 180.0 * Math.Sin(2.0 * Math.PI * (284 + dayOfYear) / 365.0);

        // Hour angle (solar noon ~ 12:30 local standard time)
        var hourAngleRad = ((localTime.Hour + 0.5) - 12.5) * 15.0 * Math.PI / 180.0;

        var sinElev = Math.Sin(latRad) * Math.Sin(declRad)
                    + Math.Cos(latRad) * Math.Cos(declRad) * Math.Cos(hourAngleRad);

        if (sinElev <= 0.02)
        {
            return 0.0;
        }

        // Clear-sky GHI (Kasten-Czeplak atmospheric transmittance + cloud attenuation)
        var clearSkyWm2 = 1098.0 * sinElev * Math.Exp(-0.057 / sinElev);
        var cloudFrac = Math.Clamp(cloudPct / 100.0, 0.0, 1.0);
        var cloudFactor = 1.0 - 0.75 * Math.Pow(cloudFrac, 3.0);

        return Math.Round(Math.Max(0.0, clearSkyWm2 * cloudFactor), 1);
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
