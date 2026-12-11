using SolarX.Domain.Prediction;

namespace SolarX.Domain.Forecasting;

public sealed record HourlyForecast(
    string Time,
    string Date,
    int Hour,
    double Irradiation,
    double ShortwaveRadiationWm2,
    double AmbientTemperatureC,
    double CloudCover,
    double Humidity,
    double WindSpeed,
    double PredictedPerInverterKw,
    double PredictedStationTotalKw);

public sealed record DailyForecast(
    string Date,
    double PeakStationKw,
    double TotalEnergyKwh,
    string PeakHour,
    double AverageCloudCover,
    double MaxTemperatureC);

public sealed record ForecastResult(
    string Source,
    string Timezone,
    double Latitude,
    double Longitude,
    int InverterCount,
    Algorithm Algorithm,
    IReadOnlyList<DailyForecast> Daily,
    IReadOnlyList<HourlyForecast> Hourly);
