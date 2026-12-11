namespace SolarX.Domain.Audit;

/// <summary>
/// Per-inverter result within a stored audit.
/// </summary>
public sealed class AuditInverter
{
    public Guid Id { get; set; }

    public Guid AuditId { get; set; }

    public string PlantId { get; set; } = string.Empty;

    public string SourceKey { get; set; } = string.Empty;

    public int Readings { get; set; }

    public double ActualKw { get; set; }

    public double ExpectedKw { get; set; }

    public double LossKw { get; set; }

    public double PerformanceRatio { get; set; }

    public int OutageCount { get; set; }

    public string Status { get; set; } = string.Empty;

    public string Recommendation { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }
}
