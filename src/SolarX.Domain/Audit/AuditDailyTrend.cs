namespace SolarX.Domain.Audit;

/// <summary>
/// Daily trend point within a stored audit.
/// </summary>
public sealed class AuditDailyTrend
{
    public Guid Id { get; set; }

    public Guid AuditId { get; set; }

    public DateOnly Date { get; set; }

    public double ActualKw { get; set; }

    public double ExpectedKw { get; set; }

    public double LossKw { get; set; }

    public double PerformanceRatio { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }
}
