namespace SolarX.Domain.Identity;

/// <summary>How long a refresh session lives, chosen at login by remember-me.</summary>
public static class RefreshTokenLifetime
{
    public static readonly TimeSpan RememberMe = TimeSpan.FromDays(30);

    public static readonly TimeSpan Default = TimeSpan.FromDays(1);

    public static TimeSpan For(bool rememberMe) => rememberMe ? RememberMe : Default;
}
