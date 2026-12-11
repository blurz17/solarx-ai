namespace SolarX.Application.Auth;

/// <summary>The session payload returned by login and refresh.</summary>
public sealed record AuthSessionResult(
    string AccessToken,
    int ExpiresIn,
    string RefreshToken,
    AuthUserSummary User);
