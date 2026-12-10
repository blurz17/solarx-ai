namespace SolarX.Domain.Identity;

/// <summary>
/// A product account. There is no email-verification column: sign-up is usable
/// immediately (D2b). Email is stored twice: the normalized form is the unique
/// login key, the display form is what the user typed.
/// </summary>
public sealed class User
{
    public const int MaxFailedLoginAttempts = 5;

    public static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);

    public Guid Id { get; set; }

    public string EmailNormalized { get; set; } = string.Empty;

    public string EmailDisplay { get; set; } = string.Empty;

    public string PasswordHash { get; set; } = string.Empty;

    public string DisplayName { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? LastLoginAt { get; set; }

    public bool IsActive { get; set; } = true;

    public int FailedLoginCount { get; set; }

    public DateTimeOffset? LockedUntil { get; set; }

    public bool IsLockedOut(DateTimeOffset now) =>
        LockedUntil is { } lockedUntil && now < lockedUntil;

    public void RegisterFailedLogin(DateTimeOffset now)
    {
        FailedLoginCount++;

        if (FailedLoginCount >= MaxFailedLoginAttempts)
        {
            LockedUntil = now + LockoutDuration;
            FailedLoginCount = 0;
        }
    }

    public void RegisterSuccessfulLogin(DateTimeOffset now)
    {
        FailedLoginCount = 0;
        LockedUntil = null;
        LastLoginAt = now;
    }
}
