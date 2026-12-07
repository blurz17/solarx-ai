namespace SolarX.Domain.Weather;

/// <summary>
/// Exact model input columns, in the order expected by the Python inference service.
/// </summary>
public static class ModelFeatureNames
{
    public const string Irradiation = "IRRADIATION";
    public const string ModuleTemperature = "MODULE_TEMPERATURE";
    public const string AmbientTemperature = "AMBIENT_TEMPERATURE";
    public const string TempDiff = "TEMP_DIFF";
    public const string RelativeHumidity = "relative_humidity_2m";
    public const string CloudCover = "cloud_cover";
    public const string WindSpeed = "wind_speed_10m";
    public const string HourSin = "HOUR_SIN";
    public const string HourCos = "HOUR_COS";

    public static readonly IReadOnlyList<string> All =
    [
        Irradiation,
        ModuleTemperature,
        AmbientTemperature,
        TempDiff,
        RelativeHumidity,
        CloudCover,
        WindSpeed,
        HourSin,
        HourCos,
    ];
}
