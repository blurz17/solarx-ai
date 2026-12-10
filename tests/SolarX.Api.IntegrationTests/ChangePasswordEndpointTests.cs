using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class ChangePasswordEndpointTests(PostgresServerFixture server) : IAsyncLifetime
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
    public async Task ChangePassword_EmptyBody_ReturnsNoContent()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var accessToken = await LoginAndGetAccessTokenAsync("alex@solarclean.demo");

        var response = await ChangePasswordAsync(accessToken, null);

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task ChangePassword_WithoutToken_ReturnsUnauthorized()
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v2/auth/change-password",
            new { currentPassword = Password, newPassword = "NewSolarX-2026!", confirmPassword = "NewSolarX-2026!" });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task ChangePassword_WrongCurrentPassword_ReturnsInvalidCurrentPassword()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var accessToken = await LoginAndGetAccessTokenAsync("alex@solarclean.demo");

        var response = await ChangePasswordAsync(
            accessToken,
            new { currentPassword = "wrong", newPassword = "NewSolarX-2026!", confirmPassword = "NewSolarX-2026!" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("title").GetString().Should().Be("invalid_current_password");
    }

    [Fact]
    public async Task ChangePassword_Valid_ChangesPasswordAndRevokesSessions()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var accessToken = await LoginAndGetAccessTokenAsync("alex@solarclean.demo", rememberMe: true);
        var refreshToken = await GetRefreshTokenAsync("alex@solarclean.demo");

        var response = await ChangePasswordAsync(
            accessToken,
            new { currentPassword = Password, newPassword = "NewSolarX-2026!", confirmPassword = "NewSolarX-2026!" });

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);

        // Old refresh token no longer works.
        var refresh = await RefreshAsync(refreshToken);
        refresh.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var problem = await refresh.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("title").GetString().Should().Be("token_expired");

        // New password works at login.
        var loggedIn = await LoginResponseAsync("alex@solarclean.demo", password: "NewSolarX-2026!");
        loggedIn.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task ChangePassword_ShortNewPassword_ReturnsValidationProblem()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var accessToken = await LoginAndGetAccessTokenAsync("alex@solarclean.demo");

        var response = await ChangePasswordAsync(
            accessToken,
            new { currentPassword = Password, newPassword = "short", confirmPassword = "short" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").GetProperty("newPassword").GetArrayLength().Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task ChangePassword_PasswordMismatch_ReturnsValidationProblem()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var accessToken = await LoginAndGetAccessTokenAsync("alex@solarclean.demo");

        var response = await ChangePasswordAsync(
            accessToken,
            new { currentPassword = Password, newPassword = "NewSolarX-2026!", confirmPassword = "Different-2026!" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").GetProperty("confirmPassword").GetArrayLength().Should().BeGreaterThan(0);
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

    private async Task<string> LoginAndGetAccessTokenAsync(string email, bool rememberMe = false, string? password = null)
    {
        var response = await LoginResponseAsync(email, rememberMe, password);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return body.GetProperty("accessToken").GetString()!;
    }

    private async Task<string> GetRefreshTokenAsync(string email, string? password = null)
    {
        var response = await LoginResponseAsync(email, password: password);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return body.GetProperty("refreshToken").GetString()!;
    }

    private async Task<HttpResponseMessage> LoginResponseAsync(string email, bool rememberMe = false, string? password = null) =>
        await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email, password = password ?? Password, rememberMe });

    private Task<HttpResponseMessage> ChangePasswordAsync(string accessToken, object? body)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v2/auth/change-password");
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", accessToken);
        return _client.SendAsync(request);
    }

    private Task<HttpResponseMessage> RefreshAsync(string refreshToken) =>
        _client.PostAsJsonAsync("/api/v2/auth/refresh", new { refreshToken });
}
