namespace SolarX.Application.Abstractions;

/// <summary>
/// Fixed-window rate-limit store. Registered as a singleton so each application
/// host (including each WebApplicationFactory in tests) gets its own counters.
/// </summary>
public interface IRateLimitStore
{
    bool TryConsume(
        string key,
        int limit,
        TimeSpan window,
        DateTimeOffset now,
        out int retryAfterSeconds);
}
