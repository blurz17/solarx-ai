namespace SolarX.Domain.Datasets;

/// <summary>
/// A single validation check emitted for a dataset. Severity is one of:
/// <c>error</c>, <c>warning</c>, <c>defaulted</c>, <c>info</c>.
/// </summary>
public sealed class DatasetCheck
{
    public Guid Id { get; set; }

    public Guid DatasetId { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Severity { get; set; } = string.Empty;

    public string Message { get; set; } = string.Empty;

    public string? FixHint { get; set; }

    public int AffectedRows { get; set; }

    public string? SampleRows { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }
}
