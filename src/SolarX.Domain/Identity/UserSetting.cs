namespace SolarX.Domain.Identity;

/// <summary>
/// A per-user setting (key/value). Display name, timezone, locale, etc.
/// </summary>
public sealed class UserSetting
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string SettingKey { get; set; } = string.Empty;

    public string SettingValue { get; set; } = string.Empty;

    public DateTimeOffset UpdatedAt { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid? CreatedByUserId { get; set; }
}
