namespace SolarX.Api.Contracts;

public sealed record ForecastLocationResponse(double Latitude, double Longitude);

public sealed record DailyForecastResponse(
    string Date,
    double PeakStationKw,
    double TotalEnergyKwh,
    string PeakHour,
    double AverageCloudCover,
    double MaxTemperatureC);

public sealed record HourlyForecastResponse(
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

public sealed record ForecastResponse(
    string Source,
    string Timezone,
    ForecastLocationResponse Location,
    int InverterCount,
    string Algorithm,
    IReadOnlyList<DailyForecastResponse> Daily,
    IReadOnlyList<HourlyForecastResponse> Hourly);
