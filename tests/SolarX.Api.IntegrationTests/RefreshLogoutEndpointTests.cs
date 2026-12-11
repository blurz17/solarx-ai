using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class RefreshLogoutEndpointTests(PostgresServerFixture server) : IAsyncLifetime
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
    public async Task Refresh_RotatesTheTokenAndTheOldOneStopsWorking()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var session = await LoginAsync("alex@solarclean.demo", rememberMe: true);
        var oldRefresh = session.GetProperty("refreshToken").GetString()!;
        var oldAccess = session.GetProperty("accessToken").GetString()!;

        var response = await RefreshAsync(oldRefresh);

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var rotated = await response.Content.ReadFromJsonAsync<JsonElement>();
        var newRefresh = rotated.GetProperty("refreshToken").GetString()!;
        var newAccess = rotated.GetProperty("accessToken").GetString()!;

        newRefresh.Should().NotBe(oldRefresh);
        newAccess.Should().NotBe(oldAccess);
        rotated.GetProperty("expiresIn").GetInt32().Should().Be(900);
        rotated.GetProperty("user").GetProperty("email").GetString().Should().Be("alex@solarclean.demo");

        var validation = await ValidateAccessTokenAsync(newAccess);
        validation.IsValid.Should().BeTrue();
        validation.Claims["role"].Should().Be("owner");

        var oldAgain = await RefreshAsync(oldRefresh);
        oldAgain.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await ReadTitleAsync(oldAgain)).Should().Be("token_expired");

        var newAgain = await RefreshAsync(newRefresh);
        newAgain.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Refresh_UnknownToken_ReturnsTokenExpired()
    {
        var response = await RefreshAsync("not-a-real-token");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");
        (await ReadTitleAsync(response)).Should().Be("token_expired");
    }

    [Fact]
    public async Task Refresh_ExpiredToken_ReturnsTokenExpired()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var session = await LoginAsync("alex@solarclean.demo", rememberMe: false);
        var refreshToken = session.GetProperty("refreshToken").GetString()!;

        await using (var dbContext = CreateDbContext())
        {
            var stored = await dbContext.RefreshTokens.SingleAsync();
            stored.ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-1);
            await dbContext.SaveChangesAsync();
        }

        var response = await RefreshAsync(refreshToken);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await ReadTitleAsync(response)).Should().Be("token_expired");
    }

    [Fact]
    public async Task Refresh_MissingToken_ReturnsValidationProblem()
    {
        var response = await RefreshAsync(token: null);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").GetProperty("refreshToken").GetArrayLength().Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task Logout_RevokesTheSessionAndIsIdempotent()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var session = await LoginAsync("alex@solarclean.demo", rememberMe: false);
        var refreshToken = session.GetProperty("refreshToken").GetString()!;

        var logout = await LogoutAsync(refreshToken, all: false);
        logout.StatusCode.Should().Be(HttpStatusCode.NoContent);

        var refresh = await RefreshAsync(refreshToken);
        refresh.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await ReadTitleAsync(refresh)).Should().Be("token_expired");

        var again = await LogoutAsync(refreshToken, all: false);
        again.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task LogoutAll_RevokesEverySessionOfTheUser()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");
        var first = await LoginAsync("alex@solarclean.demo", rememberMe: false);
        var second = await LoginAsync("alex@solarclean.demo", rememberMe: true);

        var logout = await LogoutAsync(first.GetProperty("refreshToken").GetString()!, all: true);
        logout.StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await RefreshAsync(first.GetProperty("refreshToken").GetString()!))
            .StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await RefreshAsync(second.GetProperty("refreshToken").GetString()!))
            .StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Logout_UnknownToken_StillReturnsNoContent()
    {
        var response = await LogoutAsync("unknown-token", all: true);

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    private async Task RegisterAsync(string email, string displayName)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email, password = Password, displayName });

        response.StatusCode.Should().Be(HttpStatusCode.Created);
    }

    private async Task<JsonElement> LoginAsync(string email, bool rememberMe)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email, password = Password, rememberMe });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private Task<HttpResponseMessage> RefreshAsync(string? token) =>
        _client.PostAsJsonAsync("/api/v2/auth/refresh", new { refreshToken = token });

    private Task<HttpResponseMessage> LogoutAsync(string? token, bool all) =>
        _client.PostAsJsonAsync($"/api/v2/auth/logout?all={all.ToString().ToLowerInvariant()}", new { refreshToken = token });

    private static async Task<string?> ReadTitleAsync(HttpResponseMessage response)
    {
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        return problem.GetProperty("title").GetString();
    }

    private static Task<TokenValidationResult> ValidateAccessTokenAsync(string token) =>
        new JsonWebTokenHandler().ValidateTokenAsync(
            token,
            new TokenValidationParameters
            {
                ValidIssuer = "solarx",
                ValidAudience = "solarx-api",
                IssuerSigningKey = new SymmetricSecurityKey(
                    Encoding.UTF8.GetBytes(AuthApiFactory.SigningKey)),
                ValidateIssuerSigningKey = true,
            });

    private SolarXDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;

        return new SolarXDbContext(options);
    }
}
