namespace SolarX.Domain.Audit;

/// <summary>
/// A stored fleet audit result, workspace-scoped. One audit row per audit run.
/// </summary>
public sealed class Audit
{
    public Guid Id { get; set; }

    public Guid WorkspaceId { get; set; }

    public Guid? DatasetId { get; set; }

    public string Algorithm { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public Guid CreatedByUserId { get; set; }
}
