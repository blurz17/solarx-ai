namespace SolarX.Domain.Weather;

/// <summary>
/// User-supplied weather and time inputs. Module temperature may be omitted and
/// is then estimated from ambient temperature and irradiation.
/// </summary>
public sealed record WeatherFeatures
{
    public double Irradiation { get; init; }
    public double AmbientTemperature { get; init; }
    public double? ModuleTemperature { get; init; }
    public double RelativeHumidity { get; init; }
    public double CloudCover { get; init; }
    public double WindSpeed { get; init; }
    public int Hour { get; init; }

    public double ResolveModuleTemperature() =>
        ModuleTemperature ?? AmbientTemperature + 25.0 * Irradiation;
}
