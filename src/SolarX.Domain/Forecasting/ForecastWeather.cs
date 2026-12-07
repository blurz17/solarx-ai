namespace SolarX.Domain.Forecasting;

/// <summary>
/// Weather inputs for one forecast hour, already returned in local time by the
/// weather provider (or synthesized by the clear-sky fallback).
/// </summary>
public sealed record ForecastWeatherPoint(
    DateTime Time,
    double ShortwaveRadiationWm2,
    double AmbientTemperatureC,
    double RelativeHumidity,
    double CloudCover,
    double WindSpeed)
{
    public double Irradiation => ShortwaveRadiationWm2 / 1000.0;
}

public sealed record ForecastWeather(
    string Source,
    string Timezone,
    IReadOnlyList<ForecastWeatherPoint> Points);
