namespace SolarX.Domain.Forecasting;

/// <summary>
/// Deterministic offline forecast used when the live weather provider is unavailable.
/// Mirrors the legacy Python fallback so local demos never fail without internet.
/// </summary>
public static class ClearSkyFallback
{
    public const string SourceName = "clear-sky-fallback";

    public static ForecastWeather Generate(DateTime nowLocal, int days)
    {
        days = Math.Clamp(days, 1, 7);
        var start = nowLocal.Date.AddDays(1);
        var points = new List<ForecastWeatherPoint>(24 * days);

        for (var i = 0; i < 24 * days; i++)
        {
            var time = start.AddHours(i);
            var hour = time.Hour;
            var daytime = hour is >= 6 and <= 18;
            var radiation = daytime
                ? Math.Max(0.0, 850.0 * Math.Sin(Math.PI * (hour - 6) / 12.0))
                : 0.0;
            var seasonalAngle = Math.PI * (hour - 5) / 14.0;
            var temperature = 24.0 + 9.0 * Math.Sin(seasonalAngle);
            var humidity = Math.Clamp(75.0 - 35.0 * Math.Sin(seasonalAngle), 25.0, 95.0);

            points.Add(new ForecastWeatherPoint(time, radiation, temperature, humidity, 20.0, 11.0));
        }

        return new ForecastWeather(SourceName, "Local", points);
    }
}
