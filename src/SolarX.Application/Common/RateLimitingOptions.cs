namespace SolarX.Application.Common;

/// <summary>
/// Rate limiting configuration. Enabled by default; integration tests disable it
/// so rate windows don't leak between test hosts sharing localhost.
/// </summary>
public sealed record RateLimitingOptions
{
    public bool Enabled { get; init; } = true;
}
