using System.Net;
using System.Net.Http.Json;
using FluentAssertions;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class ResetPasswordRateLimitTests(PostgresServerFixture server) : IAsyncLifetime
{
    private const string Password = "NewSolarX-2026!";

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
    public async Task ResetPassword_Returns429AfterEmailLimitExceeded()
    {
        var statusCodes = new List<HttpStatusCode>();
        for (var attempt = 0; attempt < 6; attempt++)
        {
            var response = await ResetAsync("ratelimit-reset@solarclean.demo", Password, Password);
            statusCodes.Add(response.StatusCode);
        }

        // The email limit is 5 per hour: attempts 1-5 get 404 (unknown email),
        // attempt 6 gets 429.
        statusCodes.Take(5).Should().OnlyContain(code => code == HttpStatusCode.NotFound);
        statusCodes[5].Should().Be(HttpStatusCode.TooManyRequests);
    }

    private Task<HttpResponseMessage> ResetAsync(string email, string newPassword, string confirmPassword) =>
        _client.PostAsJsonAsync(
            "/api/v2/auth/password-reset",
            new { email, newPassword, confirmPassword });
}
