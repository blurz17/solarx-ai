using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace SolarX.Api.Middleware;

/// <summary>
/// Rate limit policy for one endpoint: separate fixed windows for IP and email.
/// Counters live in memory and reset when the process restarts; they are not
/// shared between instances. A distributed store is the upgrade path.
/// </summary>
public sealed record RateLimitPolicy(
    string Name,
    int IpLimit,
    TimeSpan IpWindow,
    int EmailLimit,
    TimeSpan EmailWindow);

/// <summary>
/// Checks two fixed-window rate limits (IP and email) on each request. If
/// either window is exhausted, the request is rejected with 429 and a
/// <c>Retry-After</c> header. Applied to auth mutation endpoints via
/// <see cref="RateLimitAttribute"/>.
/// </summary>
public sealed class RateLimitFilter : IActionFilter
{
    private static readonly Dictionary<string, Window> _windows = new();

    private readonly RateLimitPolicy _policy;

    public RateLimitFilter(RateLimitPolicy policy) => _policy = policy;

    public void OnActionExecuting(ActionExecutingContext context)
    {
        var ip = context.HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var email = ExtractEmail(context.ActionArguments) ?? string.Empty;
        var now = DateTimeOffset.UtcNow;

        // IP-based window is checked first.
        if (!TryConsume($"{_policy.Name}:ip:{ip}", _policy.IpLimit, _policy.IpWindow, now, out var ipRetryAfter))
        {
            SetLimitedResponse(context, ipRetryAfter);
            return;
        }

        // Email-based window is checked second.
        if (!TryConsume($"{_policy.Name}:email:{email}", _policy.EmailLimit, _policy.EmailWindow, now, out var emailRetryAfter))
        {
            SetLimitedResponse(context, emailRetryAfter);
            return;
        }
    }

    public void OnActionExecuted(ActionExecutedContext context) { }

    private static bool TryConsume(
        string key,
        int limit,
        TimeSpan window,
        DateTimeOffset now,
        out int retryAfterSeconds)
    {
        lock (_windows)
        {
            if (!_windows.TryGetValue(key, out var w) || now >= w.ExpiresAt)
            {
                w = new Window(now + window, limit);
                _windows[key] = w;
            }

            if (w.Remaining <= 0)
            {
                retryAfterSeconds = w.RetryAfterSeconds;
                return false;
            }

            w.Remaining--;
            retryAfterSeconds = 0;
            return true;
        }
    }

    private static void SetLimitedResponse(ActionExecutingContext context, int retryAfterSeconds)
    {
        context.Result = new ObjectResult(new
        {
            type = "https://tools.ietf.org/html/rfc7231#section-6.5.4",
            title = "Too many requests",
            status = StatusCodes.Status429TooManyRequests,
            detail = $"Too many attempts. Try again in {retryAfterSeconds} seconds.",
            instance = context.HttpContext.Request.Path,
        })
        {
            StatusCode = StatusCodes.Status429TooManyRequests,
        };
        context.HttpContext.Response.Headers["Retry-After"] = retryAfterSeconds.ToString();
        context.HttpContext.Response.ContentType = "application/problem+json";
    }

    private static string? ExtractEmail(IDictionary<string, object?> arguments)
    {
        foreach (var value in arguments.Values)
        {
            var email = ExtractEmailFromObject(value);
            if (!string.IsNullOrEmpty(email))
            {
                return email;
            }
        }

        return null;
    }

    private static string? ExtractEmailFromObject(object? value)
    {
        if (value is null)
        {
            return null;
        }

        foreach (var property in value.GetType().GetProperties(
                     System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Instance))
        {
            if (property.PropertyType == typeof(string))
            {
                var propertyValue = property.GetValue(value) as string;
                if (!string.IsNullOrEmpty(propertyValue) &&
                    propertyValue.Contains('@', StringComparison.Ordinal))
                {
                    return propertyValue;
                }
            }
        }

        return null;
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

/// <summary>
/// Apply fixed-window rate limiting to an action. Windows are keyed by policy
/// name + IP and policy name + email. Counters reset on restart; not distributed.
/// </summary>
[AttributeUsage(AttributeTargets.Method, AllowMultiple = false)]
public sealed class RateLimitAttribute(string policy) : Attribute, IFilterFactory
{
    public bool IsReusable => false;

    public IFilterMetadata CreateInstance(IServiceProvider serviceProvider) =>
        new RateLimitFilter(ResolvePolicy(policy));

    private static RateLimitPolicy ResolvePolicy(string policy) =>
        policy switch
        {
            "login" => RateLimitPolicies.Login,
            "reset" => RateLimitPolicies.Reset,
            _ => throw new ArgumentOutOfRangeException(nameof(policy), $"Unknown rate limit policy '{policy}'."),
        };
}

/// <summary>
/// Predefined rate limit policies for the auth endpoints.
/// </summary>
public static class RateLimitPolicies
{
    /// <summary>Login: 10 requests per 5 minutes per IP, 5 requests per 15 minutes per email.</summary>
    public static readonly RateLimitPolicy Login = new(
        "login",
        IpLimit: 10,
        IpWindow: TimeSpan.FromMinutes(5),
        EmailLimit: 5,
        EmailWindow: TimeSpan.FromMinutes(15));

    /// <summary>Password reset: 20 requests per hour per IP, 5 requests per hour per email.</summary>
    public static readonly RateLimitPolicy Reset = new(
        "reset",
        IpLimit: 20,
        IpWindow: TimeSpan.FromHours(1),
        EmailLimit: 5,
        EmailWindow: TimeSpan.FromHours(1));
}
