using SolarX.Application.Abstractions;

namespace SolarX.Infrastructure.Persistence.Repositories;

/// <summary>
/// In-memory fixed-window rate-limit store. Registered as a singleton, so each
/// application host gets its own counters. Counters reset when the process
/// restarts and are not shared between instances.
/// </summary>
public sealed class InMemoryRateLimitStore : IRateLimitStore
{
    private readonly Dictionary<string, Window> _windows = new();

    public bool TryConsume(
        string key,
        int limit,
        TimeSpan window,
        DateTimeOffset now,
        out int retryAfterSeconds)
    {
        lock (_windows)
        {
            if (!_windows.TryGetValue(key, out var existing) || now >= existing.ExpiresAt)
            {
                existing = new Window(now + window, limit);
                _windows[key] = existing;
            }

            if (existing.Remaining <= 0)
            {
                retryAfterSeconds = existing.RetryAfterSeconds;
                return false;
            }

            existing.Remaining--;
            retryAfterSeconds = 0;
            return true;
        }
    }

    private sealed class Window
    {
        public DateTimeOffset ExpiresAt { get; }
        public int Remaining { get; set; }
        public int RetryAfterSeconds => (int)(ExpiresAt - DateTimeOffset.UtcNow).TotalSeconds;

        public Window(DateTimeOffset expiresAt, int remaining)
        {
            ExpiresAt = expiresAt;
            Remaining = remaining;
        }
    }
}
