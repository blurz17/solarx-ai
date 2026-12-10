using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace SolarX.Api.IntegrationTests;

/// <summary>
/// Boots the real API against a test database. The connection string arrives
/// through configuration, the same key the production host reads.
/// </summary>
public sealed class AuthApiFactory(string connectionString) : WebApplicationFactory<Program>
{
    public const string SigningKey = "integration-test-signing-key-0123456789abcdef";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:SolarX", connectionString);
        builder.UseSetting("Jwt:SigningKey", SigningKey);
    }
}
