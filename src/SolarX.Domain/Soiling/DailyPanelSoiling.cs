namespace SolarX.Domain.Soiling;

/// <summary>
/// Materialised per-panel-per-day soiling snapshot, computed during dataset
/// processing (P3-08 / P4-02) and by the backfill job for earlier datasets.
///
/// PK is (workspace_id, panel_id, date). Indexed by (workspace_id, date) so the
/// analytics endpoints can fetch a workspace's soiling series for a date range
/// without scanning the whole table.
/// </summary>
public sealed class DailyPanelSoiling
{
    public Guid WorkspaceId { get; set; }

    public Guid PanelId { get; set; }

    public Guid InverterId { get; set; }

    public DateOnly Date { get; set; }

    /// <summary>Daytime readings that contributed to the average.</summary>
    public int Readings { get; set; }

    public double ExpectedKwh { get; set; }

    public double ActualKwh { get; set; }

    /// <summary>Weighted mean performance ratio of the usable daytime readings.</summary>
    public double Pr { get; set; }

    /// <summary><see cref="clamp01(1 - Pr)"/></summary>
    public double SoilingRatio { get; set; }

    public double Confidence { get; set; }

    /// <summary>True when any reading was outage or suspect (critical band).</summary>
    public bool Suspect { get; set; }

    public DateTimeOffset ComputedAt { get; set; }
}
