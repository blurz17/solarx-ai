namespace SolarX.Domain.Weather;

/// <summary>
/// Feature engineering shared by simulation, auditing and forecasting.
/// </summary>
public sealed record EngineeredFeatures
{
    public double Irradiation { get; init; }
    public double ModuleTemperature { get; init; }
    public double AmbientTemperature { get; init; }
    public double TempDiff { get; init; }
    public double RelativeHumidity { get; init; }
    public double CloudCover { get; init; }
    public double WindSpeed { get; init; }
    public double HourSin { get; init; }
    public double HourCos { get; init; }

    public static EngineeredFeatures FromWeather(WeatherFeatures weather)
    {
        ArgumentNullException.ThrowIfNull(weather);
        var moduleTemperature = weather.ResolveModuleTemperature();
        return FromRaw(
            weather.Irradiation,
            weather.AmbientTemperature,
            moduleTemperature,
            weather.RelativeHumidity,
            weather.CloudCover,
            weather.WindSpeed,
            weather.Hour);
    }

    public static EngineeredFeatures FromRaw(
        double irradiation,
        double ambientTemperature,
        double moduleTemperature,
        double relativeHumidity,
        double cloudCover,
        double windSpeed,
        double hour)
    {
        var angle = 2.0 * Math.PI * hour / 24.0;
        return new EngineeredFeatures
        {
            Irradiation = irradiation,
            ModuleTemperature = moduleTemperature,
            AmbientTemperature = ambientTemperature,
            TempDiff = moduleTemperature - ambientTemperature,
            RelativeHumidity = relativeHumidity,
            CloudCover = cloudCover,
            WindSpeed = windSpeed,
            HourSin = Math.Sin(angle),
            HourCos = Math.Cos(angle),
        };
    }

    public IReadOnlyDictionary<string, double> ToRow() => new Dictionary<string, double>
    {
        [ModelFeatureNames.Irradiation] = Irradiation,
        [ModelFeatureNames.ModuleTemperature] = ModuleTemperature,
        [ModelFeatureNames.AmbientTemperature] = AmbientTemperature,
        [ModelFeatureNames.TempDiff] = TempDiff,
        [ModelFeatureNames.RelativeHumidity] = RelativeHumidity,
        [ModelFeatureNames.CloudCover] = CloudCover,
        [ModelFeatureNames.WindSpeed] = WindSpeed,
        [ModelFeatureNames.HourSin] = HourSin,
        [ModelFeatureNames.HourCos] = HourCos,
    };
}
