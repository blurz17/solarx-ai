namespace SolarX.Domain.Audit;

/// <summary>
/// A normalized inverter reading. Missing optional CSV columns have already been
/// filled with defaults by the infrastructure reader.
/// </summary>
public sealed record AuditReading(
    DateTime Time,
    string PlantId,
    string SourceKey,
    double AcPower,
    double Irradiation,
    double AmbientTemperature,
    double ModuleTemperature,
    double RelativeHumidity,
    double CloudCover,
    double WindSpeed);
