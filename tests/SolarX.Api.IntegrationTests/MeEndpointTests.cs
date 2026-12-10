using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class MeEndpointTests(PostgresServerFixture server) : IAsyncLifetime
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
    public async Task Me_WithAccessToken_ReturnsTheSignedInUser()
    {
        var registered = await RegisterAsync("Alex@SolarClean.Demo", "Alex");
        var session = await LoginAsync("alex@solarclean.demo");

        var response = await GetMeAsync(session.GetProperty("accessToken").GetString()!);

        response.StatusCode.Should().Be(HttpStatusCode.OK);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("userId").GetGuid()
            .Should().Be(registered.GetProperty("userId").GetGuid());
        body.GetProperty("email").GetString().Should().Be("Alex@SolarClean.Demo");
        body.GetProperty("displayName").GetString().Should().Be("Alex");
        body.GetProperty("workspaceId").GetGuid()
            .Should().Be(registered.GetProperty("workspaceId").GetGuid());
        body.GetProperty("roles").EnumerateArray().Select(role => role.GetString())
            .Should().Equal("owner");
    }

    [Fact]
    public async Task Me_WithoutToken_ReturnsUnauthorizedProblem()
    {
        var response = await _client.GetAsync("/api/v2/auth/me");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");

        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("title").GetString().Should().Be("unauthorized");
    }

    [Fact]
    public async Task Me_WithGarbageToken_ReturnsUnauthorized()
    {
        var response = await GetMeAsync("not-a-jwt");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Me_WithTokenSignedByAnotherKey_ReturnsUnauthorized()
    {
        var session = await LoginAsync(await RegisterAndReturnEmailAsync());
        var parts = session.GetProperty("accessToken").GetString()!.Split('.');
        var forged = $"{parts[0]}.{parts[1]}.{new string('A', parts[2].Length)}";

        var response = await GetMeAsync(forged);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    private async Task<JsonElement> RegisterAsync(string email, string displayName)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email, password = Password, displayName });

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private async Task<string> RegisterAndReturnEmailAsync()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        return "alex@solarclean.demo";
    }

    private async Task<JsonElement> LoginAsync(string email)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email, password = Password, rememberMe = false });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private Task<HttpResponseMessage> GetMeAsync(string accessToken)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v2/auth/me");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return _client.SendAsync(request);
    }
}
