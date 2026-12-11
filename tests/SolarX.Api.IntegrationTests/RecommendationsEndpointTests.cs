using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SolarX.Domain.Identity;
using SolarX.Domain.Plants;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class RecommendationsEndpointTests(PostgresServerFixture server) : IAsyncLifetime
{
    private PostgresTestDatabase _database = null!;
    private AuthApiFactory _factory = null!;
    private HttpClient _client = null!;
    private Guid _userId = Guid.Empty;
    private Guid _workspaceId = Guid.Empty;
    private Guid _panelId = Guid.Empty;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);
        _factory = new AuthApiFactory(_database.ConnectionString);
        _client = _factory.CreateClient();

        var registerResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email = "clean@solarx.demo", password = "SolarX-Demo-2026", displayName = "Clean User" });
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        var loginResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "clean@solarx.demo", password = "SolarX-Demo-2026", rememberMe = false });
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var loginBody = await loginResponse.Content.ReadFromJsonAsync<JsonElement>();
        var userBody = loginBody.GetProperty("user");
        _userId = userBody.GetProperty("userId").GetGuid();
        _workspaceId = userBody.GetProperty("workspaceId").GetGuid();
        var accessToken = loginBody.GetProperty("accessToken").GetString()!;
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        await SeedPlantInverterPanelAsync();
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();
        await _factory.DisposeAsync();
        await _database.DisposeAsync();
    }

    [Fact]
    public async Task Cleaning_GetRecommendations_HappyPath_ReturnsItems_200()
    {
        var response = await _client.GetAsync("/api/v2/recommendations/cleaning?limit=10");
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("generatedAt").ValueKind.Should().Be(JsonValueKind.String);
        body.GetProperty("summary").GetProperty("ok").ValueKind.Should().Be(JsonValueKind.Number);
        body.GetProperty("items").EnumerateArray().Count().Should().BeGreaterThanOrEqualTo(0);
    }

    [Fact]
    public async Task Cleaning_GetRecommendations_BandFilter_ReturnsMatching_200()
    {
        var response = await _client.GetAsync("/api/v2/recommendations/cleaning?band=ok");
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        foreach (var item in body.GetProperty("items").EnumerateArray())
        {
            item.GetProperty("band").GetString().Should().Be("ok");
        }
    }

    [Fact]
    public async Task Cleaning_GetRecommendations_WithoutToken_Returns401()
    {
        using var anonymous = _factory.CreateClient();
        (await anonymous.GetAsync("/api/v2/recommendations/cleaning")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Cleaning_Acknowledge_HappyPath_ReturnsUpdatedPanel_200()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd");
        var response = await _client.PostAsJsonAsync(
            $"/api/v2/recommendations/cleaning/{_panelId}/acknowledge",
            new { cleanedAt = today, note = "Washed panels" });
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("panelId").GetString().Should().Be(_panelId.ToString());
        body.GetProperty("lastCleanedAt").GetString().Should().Be(today);
    }

    [Fact]
    public async Task Cleaning_Acknowledge_UnknownPanel_Returns404()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd");
        var response = await _client.PostAsJsonAsync(
            $"/api/v2/recommendations/cleaning/{Guid.NewGuid()}/acknowledge",
            new { cleanedAt = today });
        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Cleaning_Acknowledge_WithoutToken_Returns401()
    {
        using var anonymous = _factory.CreateClient();
        (await anonymous.PostAsJsonAsync(
            $"/api/v2/recommendations/cleaning/{_panelId}/acknowledge",
            new { cleanedAt = DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd") }))
            .StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Cleaning_History_HappyPath_ReturnsAcknowledgement_200()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd");
        await _client.PostAsJsonAsync(
            $"/api/v2/recommendations/cleaning/{_panelId}/acknowledge",
            new { cleanedAt = today, note = "Washed panels" });

        var response = await _client.GetAsync($"/api/v2/recommendations/cleaning/history?panelId={_panelId}");
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var items = body.GetProperty("items");
        items.ValueKind.Should().Be(JsonValueKind.Array);
        items.EnumerateArray().Count().Should().BeGreaterThanOrEqualTo(1);
        var first = items.EnumerateArray().First();
        first.GetProperty("panelId").GetString().Should().Be(_panelId.ToString());
        first.GetProperty("note").GetString().Should().Be("Washed panels");
    }

    [Fact]
    public async Task Cleaning_History_WithoutToken_Returns401()
    {
        using var anonymous = _factory.CreateClient();
        (await anonymous.GetAsync("/api/v2/recommendations/cleaning/history")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    private async Task SeedPlantInverterPanelAsync()
    {
        await using var dbContext = CreateDbContext();
        var now = DateTimeOffset.UtcNow;
        var plant = new Plant
        {
            Id = Guid.NewGuid(),
            WorkspaceId = _workspaceId,
            Name = "Clean Plant",
            Slug = "clean-plant",
            IsDemo = false,
            CreatedAt = now,
            CreatedByUserId = _userId,
        };
        var inverter = new Inverter
        {
            Id = Guid.NewGuid(),
            PlantId = plant.Id,
            SourceKey = "INV-CLEAN",
            Name = "Inverter Clean",
            CreatedAt = now,
            CreatedByUserId = _userId,
        };
        var panel = new Panel
        {
            Id = Guid.NewGuid(),
            InverterId = inverter.Id,
            Name = "Panel Clean",
            PanelCount = 1,
            CreatedAt = now,
            CreatedByUserId = _userId,
        };
        _panelId = panel.Id;
        dbContext.Plants.Add(plant);
        dbContext.Inverters.Add(inverter);
        dbContext.Panels.Add(panel);
        await dbContext.SaveChangesAsync();
    }

    private SolarXDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;
        return new SolarXDbContext(options);
    }
}
