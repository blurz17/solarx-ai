using System.IdentityModel.Tokens.Jwt;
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
public sealed class LoginEndpointTests(PostgresServerFixture server) : IAsyncLifetime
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
    public async Task Login_ReturnsSessionAndPersistsHashedRefreshToken()
    {
        var workspaceId = await RegisterAsync("alex@solarclean.demo", "Alex");

        var response = await LoginAsync("alex@solarclean.demo", Password, rememberMe: true);

        response.StatusCode.Should().Be(HttpStatusCode.OK);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var accessToken = body.GetProperty("accessToken").GetString()!;
        var refreshToken = body.GetProperty("refreshToken").GetString()!;
        body.GetProperty("expiresIn").GetInt32().Should().Be(900);

        var user = body.GetProperty("user");
        user.GetProperty("email").GetString().Should().Be("alex@solarclean.demo");
        user.GetProperty("displayName").GetString().Should().Be("Alex");
        user.GetProperty("workspaceId").GetGuid().Should().Be(workspaceId);
        user.GetProperty("roles").EnumerateArray().Select(role => role.GetString())
            .Should().Equal("owner");

        var validation = await ValidateAccessTokenAsync(accessToken);
        validation.IsValid.Should().BeTrue();
        validation.Claims["email"].Should().Be("alex@solarclean.demo");
        validation.Claims["role"].Should().Be("owner");
        validation.Claims["workspace_id"].ToString().Should().Be(workspaceId.ToString());

        await using var dbContext = CreateDbContext();
        var stored = await dbContext.RefreshTokens.SingleAsync();
        stored.TokenHash.Should().Be(RefreshTokenHash(refreshToken));
        stored.TokenHash.Should().NotBe(refreshToken);
        stored.UserId.Should().Be(user.GetProperty("userId").GetGuid());
        (stored.ExpiresAt - stored.IssuedAt).TotalDays.Should().BeApproximately(30, 0.001);
    }

    [Fact]
    public async Task Login_WithoutRememberMe_UsesAOneDayRefreshToken()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");

        var response = await LoginAsync("alex@solarclean.demo", Password, rememberMe: false);

        response.StatusCode.Should().Be(HttpStatusCode.OK);

        await using var dbContext = CreateDbContext();
        var stored = await dbContext.RefreshTokens.SingleAsync();
        (stored.ExpiresAt - stored.IssuedAt).TotalDays.Should().BeApproximately(1, 0.001);
    }

    [Fact]
    public async Task Login_WrongPassword_ReturnsInvalidCredentialsAndCountsTheFailure()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");

        var response = await LoginAsync("alex@solarclean.demo", "wrong-password", rememberMe: false);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");

        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("title").GetString().Should().Be("invalid_credentials");

        await using var dbContext = CreateDbContext();
        var user = await dbContext.Users.SingleAsync();
        user.FailedLoginCount.Should().Be(1);
        user.LastLoginAt.Should().BeNull();
        (await dbContext.RefreshTokens.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task Login_AfterFiveFailures_IsLockedOut()
    {
        await RegisterAsync("alex@solarclean.demo", "Alex");

        for (var attempt = 0; attempt < 5; attempt++)
        {
            var failure = await LoginAsync("alex@solarclean.demo", "wrong-password", rememberMe: false);
            failure.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }

        var locked = await LoginAsync("alex@solarclean.demo", Password, rememberMe: false);

        locked.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        await using var dbContext = CreateDbContext();
        var user = await dbContext.Users.SingleAsync();
        user.LockedUntil.Should().NotBeNull();
        user.LockedUntil!.Value.Should().BeCloseTo(
            DateTimeOffset.UtcNow.AddMinutes(15),
            TimeSpan.FromMinutes(1));
        (await dbContext.RefreshTokens.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task Login_UnknownEmail_ReturnsInvalidCredentials()
    {
        var response = await LoginAsync("nobody@solarclean.demo", Password, rememberMe: false);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("title").GetString().Should().Be("invalid_credentials");
    }

    [Fact]
    public async Task Login_MissingPassword_ReturnsValidationProblem()
    {
        var response = await LoginAsync("alex@solarclean.demo", password: null, rememberMe: false);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").GetProperty("password").GetArrayLength().Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task Login_RateLimit_Returns429AfterEmailLimitExceeded()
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
        limited.Content.Headers.Contains("Retry-After").Should().BeTrue();
    }

    [Fact]
    public async Task Login_RateLimit_IpLimitAfterMultipleEmails()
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

    private Task<HttpResponseMessage> LoginAsync(string email, string? password, bool rememberMe) =>
        _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email, password, rememberMe });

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

    private static string RefreshTokenHash(string token) =>
        Convert.ToHexStringLower(
            System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    private SolarXDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;

        return new SolarXDbContext(options);
    }
}
