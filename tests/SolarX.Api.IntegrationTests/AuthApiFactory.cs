using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SolarX.Api.IntegrationTests;

/// <summary>
/// Boots the real API against a test database. The connection string arrives
/// through configuration, the same key the production host reads.
/// Rate limiting is disabled so rate windows don't leak between test hosts
/// sharing localhost; use <see cref="RateLimitedAuthApiFactory"/> for the
/// tests that specifically assert 429 responses.
/// </summary>
public class AuthApiFactory(string connectionString, Action<IWebHostBuilder>? additionalConfigure = null) : WebApplicationFactory<Program>
{
    public const string SigningKey = "integration-test-signing-key-0123456789abcdef";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:SolarX", connectionString);
        builder.UseSetting("Jwt:SigningKey", SigningKey);
        builder.UseSetting("RateLimiting:Enabled", "false");
        additionalConfigure?.Invoke(builder);
    }
}

/// <summary>
/// Like <see cref="AuthApiFactory"/>, but with rate limiting enabled, for the
/// tests that assert 429 responses on /auth/login and /auth/password-reset.
/// </summary>
public sealed class RateLimitedAuthApiFactory(string connectionString) : AuthApiFactory(connectionString)
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseSetting("RateLimiting:Enabled", "true");
    }
}
