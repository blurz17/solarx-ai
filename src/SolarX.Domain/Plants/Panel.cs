namespace SolarX.Domain.Plants;

/// <summary>
/// A panel (or panel string) attached to an inverter.
/// </summary>
public sealed class Panel
{
    public Guid Id { get; set; }

    public Guid InverterId { get; set; }

    public string Name { get; set; } = string.Empty;

    public int PanelCount { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }
}
