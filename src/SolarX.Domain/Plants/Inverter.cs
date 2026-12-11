namespace SolarX.Domain.Plants;

/// <summary>
/// An inverter inside a plant. <see cref="SourceKey"/> matches the CSV
/// <c>SOURCE_KEY</c> / <c>inverter_id</c> column used during ingestion.
/// </summary>
public sealed class Inverter
{
    public Guid Id { get; set; }

    public Guid PlantId { get; set; }

    public string SourceKey { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }
}
