using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SolarX.Domain.Identity;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class RegisterEndpointTests(PostgresServerFixture server) : IAsyncLifetime
{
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
    public async Task Register_ReturnsCreatedWithUserSummary()
    {
        var response = await RegisterAsync("Alex@SolarClean.Demo", "SolarX-Demo-2026", "Alex");

        response.StatusCode.Should().Be(HttpStatusCode.Created);

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("userId").GetGuid().Should().NotBeEmpty();
        body.GetProperty("email").GetString().Should().Be("Alex@SolarClean.Demo");
        body.GetProperty("displayName").GetString().Should().Be("Alex");
        body.GetProperty("workspaceId").GetGuid().Should().NotBeEmpty();
        body.GetProperty("roles").EnumerateArray().Select(role => role.GetString())
            .Should().Equal("owner");
    }

    [Fact]
    public async Task Register_PersistsUserWorkspaceAndOwnerMembership()
    {
        await RegisterAsync("alex@solarclean.demo", "SolarX-Demo-2026", "Alex");

        await using var dbContext = CreateDbContext();

        var user = await dbContext.Users.SingleAsync();
        user.EmailNormalized.Should().Be("alex@solarclean.demo");
        user.EmailDisplay.Should().Be("alex@solarclean.demo");
        user.DisplayName.Should().Be("Alex");
        user.IsActive.Should().BeTrue();
        new PasswordHasher<User>()
            .VerifyHashedPassword(user, user.PasswordHash, "SolarX-Demo-2026")
            .Should().NotBe(PasswordVerificationResult.Failed);

        var workspace = await dbContext.Workspaces.SingleAsync();
        workspace.Name.Should().Be("Alex's farm");
        workspace.IsDemo.Should().BeTrue();
        workspace.Plan.Should().Be("demo");
        workspace.CreatedByUserId.Should().Be(user.Id);

        var member = await dbContext.WorkspaceMembers.SingleAsync();
        member.WorkspaceId.Should().Be(workspace.Id);
        member.UserId.Should().Be(user.Id);
        member.Role.Should().Be(WorkspaceRole.Owner);
    }

    [Fact]
    public async Task Register_SeedsDemoDataAndCurrentWorkspaceReturnsSummary()
    {
        var registerResponse = await RegisterAsync("workspace@solarclean.demo", "SolarX-Demo-2026", "Workspace User");
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        var registration = await registerResponse.Content.ReadFromJsonAsync<JsonElement>();
        var workspaceId = registration.GetProperty("workspaceId").GetGuid();

        var loginResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "workspace@solarclean.demo", password = "SolarX-Demo-2026", rememberMe = false });
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var login = await loginResponse.Content.ReadFromJsonAsync<JsonElement>();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer", login.GetProperty("accessToken").GetString());

        var workspaceResponse = await _client.GetAsync("/api/v2/workspaces/current");
        workspaceResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var workspace = await workspaceResponse.Content.ReadFromJsonAsync<JsonElement>();
        workspace.EnumerateObject().Select(property => property.Name)
            .Should().BeEquivalentTo("id", "name", "isDemo", "plan", "panelCount", "plantCount", "createdAt");
        workspace.GetProperty("id").GetString().Should().Be(workspaceId.ToString());
        workspace.GetProperty("name").GetString().Should().Be("Workspace User's farm");
        workspace.GetProperty("isDemo").GetBoolean().Should().BeTrue();
        workspace.GetProperty("plan").GetString().Should().Be("demo");
        workspace.GetProperty("panelCount").GetInt32().Should().BeGreaterThan(0);
        workspace.GetProperty("plantCount").GetInt32().Should().BeGreaterThan(0);
        workspace.GetProperty("createdAt").GetString().Should().NotBeNullOrWhiteSpace();

        await using var dbContext = CreateDbContext();
        var plantIds = await dbContext.Plants
            .Where(plant => plant.WorkspaceId == workspaceId)
            .Select(plant => plant.Id)
            .ToListAsync();
        plantIds.Should().NotBeEmpty();
        (await dbContext.Readings.CountAsync(reading => plantIds.Contains(reading.PlantId)))
            .Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task Register_TwoAccounts_SeedsBothDemoWorkspaces()
    {
        var firstResponse = await RegisterAsync("first-seed@solarclean.demo", "SolarX-Demo-2026", "First Seed");
        var secondResponse = await RegisterAsync("second-seed@solarclean.demo", "SolarX-Demo-2026", "Second Seed");

        firstResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        secondResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        var first = await firstResponse.Content.ReadFromJsonAsync<JsonElement>();
        var second = await secondResponse.Content.ReadFromJsonAsync<JsonElement>();
        var workspaceIds = new[]
        {
            first.GetProperty("workspaceId").GetGuid(),
            second.GetProperty("workspaceId").GetGuid(),
        };

        await using var dbContext = CreateDbContext();
        foreach (var workspaceId in workspaceIds)
        {
            var plantIds = await dbContext.Plants
                .Where(plant => plant.WorkspaceId == workspaceId)
                .Select(plant => plant.Id)
                .ToListAsync();
            plantIds.Should().NotBeEmpty();
            (await dbContext.Readings.CountAsync(reading => plantIds.Contains(reading.PlantId)))
                .Should().BeGreaterThan(0);
        }
    }

    [Fact]
    public async Task Register_DuplicateEmailIgnoringCase_ReturnsEmailTaken()
    {
        await RegisterAsync("alex@solarclean.demo", "SolarX-Demo-2026", "Alex");

        var response = await RegisterAsync(" ALEX@SolarClean.Demo ", "SolarX-Demo-2026", "Alex");

        response.StatusCode.Should().Be(HttpStatusCode.Conflict);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");

        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("title").GetString().Should().Be("email_taken");

        await using var dbContext = CreateDbContext();
        (await dbContext.Users.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task Register_WithoutDisplayName_UsesPersonalWorkspace()
    {
        var response = await RegisterAsync("alex@solarclean.demo", "SolarX-Demo-2026", displayName: null);

        response.StatusCode.Should().Be(HttpStatusCode.Created);

        await using var dbContext = CreateDbContext();
        (await dbContext.Workspaces.SingleAsync()).Name.Should().Be("Personal workspace");
        (await dbContext.Users.SingleAsync()).DisplayName.Should().Be("alex");
    }

    [Fact]
    public async Task Register_ShortPassword_ReturnsValidationProblemAndWritesNothing()
    {
        var response = await RegisterAsync("alex@solarclean.demo", "short", "Alex");

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);

        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        problem.GetProperty("errors").GetProperty("password").EnumerateArray()
            .Select(message => message.GetString())
            .Should().Contain(message => message!.Contains("at least 10 characters"));

        await using var dbContext = CreateDbContext();
        (await dbContext.Users.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task Register_SucceedsWhenDemoDatasetIsMissing()
    {
        var missingDataFactory = new AuthApiFactory(
            _database.ConnectionString,
            builder => builder.UseSetting("Data:DemoDatasetPath", "data/processed/does-not-exist.csv"));

        using var client = missingDataFactory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email = "missing-data@solarclean.demo", password = "SolarX-Demo-2026", displayName = "MissingData" });

        response.StatusCode.Should().Be(HttpStatusCode.Created);
    }

    private Task<HttpResponseMessage> RegisterAsync(string email, string password, string? displayName) =>
        _client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email, password, displayName });

    private SolarXDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;

        return new SolarXDbContext(options);
    }
}
