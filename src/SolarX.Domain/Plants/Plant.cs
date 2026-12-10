namespace SolarX.Domain.Plants;

/// <summary>
/// A solar plant registered inside a workspace. A workspace owns one or more
/// plants; each plant owns one or more inverters.
/// </summary>
public sealed class Plant
{
    public Guid Id { get; set; }

    public Guid WorkspaceId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Slug { get; set; } = string.Empty;

    public bool IsDemo { get; set; } = true;

    public DateTimeOffset CreatedAt { get; set; }

    public Guid CreatedByUserId { get; set; }
}
