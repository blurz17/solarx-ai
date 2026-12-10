using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class LoginRateLimitTests(PostgresServerFixture server) : IAsyncLifetime
{
    private const string Password = "SolarX-Demo-2026";

    private PostgresTestDatabase _database = null!;
    private RateLimitedAuthApiFactory _factory = null!;
    private HttpClient _client = null!;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);
        _factory = new RateLimitedAuthApiFactory(_database.ConnectionString);
        _client = _factory.CreateClient();
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();
        await _factory.DisposeAsync();
        await _database.DisposeAsync();
    }

    [Fact]
    public async Task Login_Returns429AfterEmailLimitExceeded()
    {
        await RegisterAsync("ratelimit@solarclean.demo", "RateLimit");

        var statusCodes = new List<HttpStatusCode>();
        for (var attempt = 0; attempt < 6; attempt++)
        {
            var response = await _client.PostAsJsonAsync(
                "/api/v2/auth/login",
                new { email = "ratelimit@solarclean.demo", password = "wrong-password", rememberMe = false });
            statusCodes.Add(response.StatusCode);
        }

        // The email limit is 5 per 15 minutes: attempts 1-5 get 401, attempt 6 gets 429.
        statusCodes.Take(5).Should().OnlyContain(code => code == HttpStatusCode.Unauthorized);
        statusCodes[5].Should().Be(HttpStatusCode.TooManyRequests);

        var limited = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "ratelimit@solarclean.demo", password = "wrong-password", rememberMe = false });

        limited.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        limited.Headers.Contains("Retry-After").Should().BeTrue();
    }

    [Fact]
    public async Task Login_Returns429AfterIpLimitExceeded()
    {
        // Use different emails so the per-email limit isn't hit; the per-IP
        // limit (10 per 5 minutes) is what triggers.
        var statusCodes = new List<HttpStatusCode>();
        for (var attempt = 0; attempt < 11; attempt++)
        {
            var response = await _client.PostAsJsonAsync(
                "/api/v2/auth/login",
                new { email = "ratelimit-ip-" + attempt + "@solarclean.demo", password = "wrong-password", rememberMe = false });
            statusCodes.Add(response.StatusCode);
        }

        statusCodes.Take(10).Should().OnlyContain(code => code == HttpStatusCode.Unauthorized);
        statusCodes[10].Should().Be(HttpStatusCode.TooManyRequests);
    }

    private async Task<Guid> RegisterAsync(string email, string displayName)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email, password = Password, displayName });

        response.StatusCode.Should().Be(HttpStatusCode.Created);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return body.GetProperty("workspaceId").GetGuid();
    }
}
