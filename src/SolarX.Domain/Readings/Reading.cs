namespace SolarX.Domain.Readings;

/// <summary>
/// A single inverter reading time-series row. One row per inverter per
/// timestamp, sourced from uploaded CSVs or the seeded demo dataset.
/// </summary>
public sealed class Reading
{
    public Guid Id { get; set; }

    public Guid PlantId { get; set; }

    public Guid? InverterId { get; set; }

    public string SourceKey { get; set; } = string.Empty;

    public DateTimeOffset Timestamp { get; set; }

    public double AcPowerKw { get; set; }

    public double Irradiation { get; set; }

    public double AmbientTemperature { get; set; }

    public double ModuleTemperature { get; set; }

    public double RelativeHumidity { get; set; }

    public double CloudCover { get; set; }

    public double WindSpeed { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }

    /// <summary>
    /// The dataset that produced this reading, set during dataset processing.
    /// Null for readings seeded outside of a dataset (e.g. the bundled demo).
    /// </summary>
    public Guid? DatasetId { get; set; }
}
