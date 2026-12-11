using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SolarX.Application.Abstractions;
using SolarX.Domain.Identity;
using SolarX.Domain.Soiling;
using SolarX.Domain.Weather;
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
        _factory = new AuthApiFactory(_database.ConnectionString, builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<IAiInferenceClient>();
            services.AddSingleton<IAiInferenceClient>(new FakeInferenceClient());
        }));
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

        await WaitForProcessedDatasetAsync(workspaceId);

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

        foreach (var workspaceId in workspaceIds)
        {
            await WaitForProcessedDatasetAsync(workspaceId);
        }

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
    public async Task Register_QueuesDemoDataset_AndMaterializesAnalytics()
    {
        var registerResponse = await RegisterAsync("analytics-seed@solarclean.demo", "SolarX-Demo-2026", "Analytics Seed");
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        var registration = await registerResponse.Content.ReadFromJsonAsync<JsonElement>();
        var workspaceId = registration.GetProperty("workspaceId").GetGuid();
        var userId = registration.GetProperty("userId").GetGuid();

        var loginResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "analytics-seed@solarclean.demo", password = "SolarX-Demo-2026", rememberMe = false });
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var login = await loginResponse.Content.ReadFromJsonAsync<JsonElement>();
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer", login.GetProperty("accessToken").GetString());

        await WaitForProcessedDatasetAsync(workspaceId);

        await using var dbContext = CreateDbContext();
        var soilingRows = await dbContext.DailyPanelSoilings
            .Where(row => row.WorkspaceId == workspaceId)
            .ToListAsync();
        soilingRows.Should().NotBeEmpty();
        soilingRows.Should().Contain(row => row.SoilingRatio > 0);

        var kpisResponse = await _client.GetAsync("/api/v2/analytics/kpis?from=2020-06-01&to=2020-06-30");
        kpisResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var kpis = await kpisResponse.Content.ReadFromJsonAsync<JsonElement>();
        kpis.GetProperty("totalPanels").GetInt32().Should().BeGreaterThan(0);
        var confidentSoilingRows = soilingRows
            .Where(row => row.Confidence >= SoilingPolicy.MinConfidenceForKpi)
            .ToList();
        var expectedAverageSoiling = confidentSoilingRows.Count > 0
            ? confidentSoilingRows.Average(row => row.SoilingRatio)
            : 0.0;
        var expectedEnergyLost = confidentSoilingRows.Sum(row => Math.Max(0.0, row.ExpectedKwh - row.ActualKwh));
        kpis.GetProperty("averageSoilingRatio").GetDouble().Should().BeApproximately(expectedAverageSoiling, 1e-9);
        kpis.GetProperty("energyLostKwh").GetDouble().Should().BeApproximately(expectedEnergyLost, 1e-9);

        var trendResponse = await _client.GetAsync("/api/v2/analytics/soiling-trend?from=2020-06-01&to=2020-06-30");
        trendResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var trend = await trendResponse.Content.ReadFromJsonAsync<JsonElement>();
        trend.GetProperty("points").GetArrayLength().Should().BeGreaterThan(0);
        trend.GetProperty("points").EnumerateArray()
            .All(point => DateOnly.Parse(point.GetProperty("date").GetString()!) is var date
                && date >= new DateOnly(2020, 6, 1)
                && date <= new DateOnly(2020, 6, 30))
            .Should().BeTrue();

        var dataset = await dbContext.Datasets.SingleAsync(item => item.WorkspaceId == workspaceId);
        dataset.Status.Should().Be("processed");
        dataset.Algorithm.Should().Be("gradient-boosting");
        (await dbContext.Predictions.CountAsync(prediction => prediction.UserId == userId
            && prediction.WorkspaceId == workspaceId)).Should().BeGreaterThan(0);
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

    private async Task WaitForProcessedDatasetAsync(Guid workspaceId)
    {
        var timeout = DateTime.UtcNow.AddSeconds(90);
        while (DateTime.UtcNow < timeout)
        {
            await using var dbContext = CreateDbContext();
            var status = await dbContext.Datasets
                .Where(dataset => dataset.WorkspaceId == workspaceId)
                .Select(dataset => dataset.Status)
                .SingleOrDefaultAsync();
            if (status is "processed" or "failed" or "invalid")
            {
                status.Should().Be("processed");
                return;
            }

            await Task.Delay(250);
        }

        throw new TimeoutException($"Demo dataset for workspace {workspaceId} was not processed within 90 seconds.");
    }

    private sealed class FakeInferenceClient : IAiInferenceClient
    {
        public Task<AiInferenceResult> InferAsync(
            AiInferenceRequest request,
            CancellationToken cancellationToken = default)
        {
            var predictions = Enumerable.Repeat(700.0, request.Rows.Count).ToArray();
            IReadOnlyDictionary<string, IReadOnlyList<double>> allAlgorithms =
                new Dictionary<string, IReadOnlyList<double>>
                {
                    ["Gradient Boosting"] = predictions,
                    ["XGBoost"] = predictions,
                    ["Random Forest"] = predictions,
                    ["Linear Regression"] = predictions,
                };
            return Task.FromResult(new AiInferenceResult(predictions, allAlgorithms));
        }

        public Task<IReadOnlyList<string>> GetLoadedAlgorithmsAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<string>>(["Gradient Boosting", "XGBoost", "Random Forest", "Linear Regression"]);
    }
}
