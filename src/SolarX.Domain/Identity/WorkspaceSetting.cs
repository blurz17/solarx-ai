namespace SolarX.Domain.Identity;

/// <summary>
/// A per-workspace setting (key/value). Active model id, plan, etc.
/// </summary>
public sealed class WorkspaceSetting
{
    public Guid Id { get; set; }

    public Guid WorkspaceId { get; set; }

    public string SettingKey { get; set; } = string.Empty;

    public string SettingValue { get; set; } = string.Empty;

    public DateTimeOffset UpdatedAt { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }
}
