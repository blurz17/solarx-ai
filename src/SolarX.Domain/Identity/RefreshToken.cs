namespace SolarX.Domain.Identity;

/// <summary>
/// One refresh session. The client holds the opaque token; only its SHA-256
/// hash is stored, so a database leak does not yield usable tokens. A session
/// ends by expiry or by being revoked, and rotation records the replacement in
/// <see cref="ReplacedById"/> so a reused token can be detected.
/// </summary>
public sealed class RefreshToken
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public User? User { get; set; }

    public string TokenHash { get; set; } = string.Empty;

    public DateTimeOffset IssuedAt { get; set; }

    public DateTimeOffset ExpiresAt { get; set; }

    public DateTimeOffset? RevokedAt { get; set; }

    public Guid? ReplacedById { get; set; }

    public string? DeviceLabel { get; set; }

    public string? Ip { get; set; }

    public bool IsActive(DateTimeOffset now) => RevokedAt is null && now < ExpiresAt;
}
