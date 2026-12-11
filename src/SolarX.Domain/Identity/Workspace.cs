namespace SolarX.Domain.Identity;

/// <summary>
/// The single-tenant container every user gets at sign-up (D2). Phase 2 fills it
/// with the seeded demo plant and readings; <see cref="IsDemo"/> describes that
/// seeded data, not the account.
/// </summary>
public sealed class Workspace
{
    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Slug { get; set; } = string.Empty;

    public bool IsDemo { get; set; } = true;

    public string Plan { get; set; } = "demo";

    public DateTimeOffset CreatedAt { get; set; }

    public Guid CreatedByUserId { get; set; }
}
