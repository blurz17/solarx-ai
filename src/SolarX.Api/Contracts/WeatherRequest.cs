using SolarX.Domain.Weather;

namespace SolarX.Api.Contracts;

public sealed record WeatherRequest
{
    public double Irradiation { get; init; }
    public double AmbientTemperature { get; init; }
    public double? ModuleTemperature { get; init; }
    public double RelativeHumidity { get; init; }
    public double CloudCover { get; init; }
    public double WindSpeed { get; init; }
    public int Hour { get; init; }

    public WeatherFeatures ToDomain() => new()
    {
        Irradiation = Irradiation,
        AmbientTemperature = AmbientTemperature,
        ModuleTemperature = ModuleTemperature,
        RelativeHumidity = RelativeHumidity,
        CloudCover = CloudCover,
        WindSpeed = WindSpeed,
        Hour = Hour,
    };
}
