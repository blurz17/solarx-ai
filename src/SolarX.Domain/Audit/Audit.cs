namespace SolarX.Domain.Audit;

/// <summary>
/// A stored fleet audit result. Workspace-scoped when called from an
/// authenticated context (phase 2+), nullable for the pre-existing anonymous
/// audit endpoints until P7-07 flips them to [Authorize].
/// </summary>
public sealed class Audit
{
    public Guid Id { get; set; }

    public Guid? WorkspaceId { get; set; }

    public Guid? DatasetId { get; set; }

    public string Algorithm { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }
}
