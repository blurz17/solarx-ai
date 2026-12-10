using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class ResetPasswordEndpointTests(PostgresServerFixture server) : IAsyncLifetime
{
    private const string Password = "SolarX-Demo-2026";

    private PostgresTestDatabase _database = null!;
    private AuthApiFactory _factory = null!;
    private HttpClient _client = null!;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);
        _factory = new AuthApiFactory(_database.ConnectionString);
        _client = _factory.CreateClient();
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();
        await _factory.DisposeAsync();
        await _database.DisposeAsync();
    }

    [Fact]
    public async Task ResetPassword_ReplacesPasswordAndRevokesSessions()
    {
        var workspaceId = await RegisterAsync("alex@solarclean.demo", "Alex");
        var session = await LoginResponseAsync("alex@solarclean.demo", rememberMe: true);
        var sessionBody = await session.Content.ReadFromJsonAsync<JsonElement>();

        var response = await ResetAsync("alex@solarclean.demo", "NewSolarX-2026", "NewSolarX-2026");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);

        // Old refresh token no longer works.
        var refreshAgain = await RefreshAsync(sessionBody.GetProperty("refreshToken").GetString()!);
        refreshAgain.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var problem = await refreshAgain.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("title").GetString().Should().Be("token_expired");

        // New password works at login.
        var loginResponse = await LoginResponseAsync("alex@solarclean.demo", password: "NewSolarX-2026");
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var loggedIn = await loginResponse.Content.ReadFromJsonAsync<JsonElement>();
        loggedIn.GetProperty("user").GetProperty("workspaceId").GetGuid()
            .Should().Be(workspaceId);
    }

    [Fact]
    public async Task ResetPassword_UnknownEmail_ReturnsNotFoundAndChangesNothing()
    {
        var response = await ResetAsync("nobody@solarclean.demo", "NewSolarX-2026", "NewSolarX-2026");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("title").GetString().Should().Be("not_found");
    }

    [Fact]
    public async Task ResetPassword_ConfirmMismatch_ReturnsValidationProblemAndChangesNothing()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");

        var response = await ResetAsync("alex@solarclean.demo", "NewSolarX-2026", "Different-2026");

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").GetProperty("confirmPassword").GetArrayLength().Should().BeGreaterThan(0);

        // Old password still works.
        var loginResponse = await LoginResponseAsync("alex@solarclean.demo", password: Password);
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task ResetPassword_ShortPassword_ReturnsValidationProblem()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");

        var response = await ResetAsync("alex@solarclean.demo", "short", "short");

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").GetProperty("newPassword").GetArrayLength().Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task ResetPassword_RateLimit_Returns429AfterEmailLimitExceeded()
    {
        var statusCodes = new List<HttpStatusCode>();
        for (var attempt = 0; attempt < 6; attempt++)
        {
            var response = await ResetAsync("ratelimit-reset@solarclean.demo", "NewSolarX-2026!", "NewSolarX-2026!");
            statusCodes.Add(response.StatusCode);
        }

        // The email limit is 5 per hour: attempts 1-5 get 404 (unknown email),
        // attempt 6 gets 429.
        statusCodes.Take(5).Should().OnlyContain(code => code == HttpStatusCode.NotFound);
        statusCodes[5].Should().Be(HttpStatusCode.TooManyRequests);
    }

    [Fact]
    public async Task ResetPassword_ClearsLockout()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");

        // Lock the account with 5 failures.
        for (var attempt = 0; attempt < 5; attempt++)
        {
            await LoginResponseAsync("alex@solarclean.demo", password: "wrong-password");
        }

        var locked = await LoginResponseAsync("alex@solarclean.demo", password: Password);
        locked.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var reset = await ResetAsync("alex@solarclean.demo", "NewSolarX-2026", "NewSolarX-2026");
        reset.StatusCode.Should().Be(HttpStatusCode.NoContent);

        var loggedIn = await LoginResponseAsync("alex@solarclean.demo", password: "NewSolarX-2026");
        loggedIn.StatusCode.Should().Be(HttpStatusCode.OK);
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

    private Task<HttpResponseMessage> LoginResponseAsync(string email, bool rememberMe = false, string? password = null) =>
        _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email, password = password ?? Password, rememberMe });

    private Task<HttpResponseMessage> ResetAsync(string email, string newPassword, string confirmPassword) =>
        _client.PostAsJsonAsync(
            "/api/v2/auth/reset-password",
            new { email, newPassword, confirmPassword });

    private Task<HttpResponseMessage> RefreshAsync(string refreshToken) =>
        _client.PostAsJsonAsync("/api/v2/auth/refresh", new { refreshToken });
}
