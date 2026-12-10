using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using SolarX.Api.IntegrationTests;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class SettingsEndpointTests(PostgresServerFixture server) : IAsyncLifetime
{
    private PostgresTestDatabase _database = null!;
    private AuthApiFactory _factory = null!;
    private HttpClient _client = null!;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);
        _factory = new AuthApiFactory(_database.ConnectionString);
        _client = _factory.CreateClient();

        var registerResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email = "settings@solarx.demo", password = "SolarX-Demo-2026", displayName = "Settings User" });
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        var loginResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "settings@solarx.demo", password = "SolarX-Demo-2026", rememberMe = false });
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var loginBody = await loginResponse.Content.ReadFromJsonAsync<JsonElement>();
        var accessToken = loginBody.GetProperty("accessToken").GetString()!;
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();
        await _factory.DisposeAsync();
        await _database.DisposeAsync();
    }

    [Fact]
    public async Task Profile_Get_ReturnsCurrentValues_200()
    {
        var profile = await GetJson<JsonElement>("/api/v2/settings/profile");
        profile.GetProperty("email").GetString().Should().Be("settings@solarx.demo");
        profile.GetProperty("displayName").GetString().Should().Be("Settings User");
        profile.TryGetProperty("timezone", out var tz).Should().BeTrue();
        profile.TryGetProperty("locale", out var _).Should().BeTrue();
    }

    [Fact]
    public async Task Profile_Get_WithoutToken_Returns401()
    {
        using var anonymous = _factory.CreateClient();
        var response = await anonymous.GetAsync("/api/v2/settings/profile");
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Profile_Put_UpdatesDisplayNameTimezoneLocale_200()
    {
        var response = await _client.PutAsJsonAsync("/api/v2/settings/profile", new
        {
            displayName = "Updated Name",
            timezone = "Asia/Kolkata",
            locale = "en",
        });
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        var profile = await GetJson<JsonElement>("/api/v2/settings/profile");
        profile.GetProperty("displayName").GetString().Should().Be("Updated Name");
        profile.GetProperty("timezone").GetString().Should().Be("Asia/Kolkata");
        profile.GetProperty("locale").GetString().Should().Be("en");
        // email is unchanged when not supplied
        profile.GetProperty("email").GetString().Should().Be("settings@solarx.demo");
    }

    [Fact]
    public async Task Profile_Put_EmailTakenByAnotherAccount_Returns409()
    {
        // Register a second account so its email is taken.
        var second = _factory.CreateClient();
        var registerResponse = await second.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email = "other@solarx.demo", password = "SolarX-Demo-2026", displayName = "Other" });
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        var response = await _client.PutAsJsonAsync("/api/v2/settings/profile", new
        {
            email = "other@solarx.demo",
        });
        response.StatusCode.Should().Be(HttpStatusCode.Conflict);
        var body = await response.Content.ReadAsStringAsync();
        body.Should().Contain("email_taken");
    }

    [Fact]
    public async Task Profile_Put_WithoutToken_Returns401()
    {
        using var anonymous = _factory.CreateClient();
        var response = await anonymous.PutAsJsonAsync(
            "/api/v2/settings/profile",
            new { displayName = "X" });
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    // NOTE: the "workspace not found" 404 branch is unreachable through the public
    // API: registration always creates a workspace and login requires one. It is
    // exercised at the handler level instead.

    private async Task<T> GetJson<T>(string path)
    {
        var response = await _client.GetAsync(path);
        var body = await response.Content.ReadAsStringAsync();
        if (response.StatusCode != HttpStatusCode.OK)
        {
            Console.WriteLine($"DEBUG {path} -> {response.StatusCode}: {body}");
        }
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return JsonSerializer.Deserialize<T>(body, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
    }
}
