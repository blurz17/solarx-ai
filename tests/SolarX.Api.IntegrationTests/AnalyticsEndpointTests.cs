using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SolarX.Domain.Identity;
using SolarX.Domain.Plants;
using SolarX.Domain.Readings;
using SolarX.Domain.Soiling;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class AnalyticsEndpointTests(PostgresServerFixture server) : IAsyncLifetime
{
    private PostgresTestDatabase _database = null!;
    private AuthApiFactory _factory = null!;
    private HttpClient _client = null!;
    private Guid _userId = Guid.Empty;
    private Guid _workspaceId = Guid.Empty;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);
        _factory = new AuthApiFactory(_database.ConnectionString);
        _client = _factory.CreateClient();

        var registerResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email = "analyst@solarclean.demo", password = "SolarX-Demo-2026", displayName = "Analyst" });
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        var registerBody = await registerResponse.Content.ReadFromJsonAsync<JsonElement>();
        _userId = registerBody.GetProperty("userId").GetGuid();
        _workspaceId = registerBody.GetProperty("workspaceId").GetGuid();

        var loginResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "analyst@solarclean.demo", password = "SolarX-Demo-2026", rememberMe = false });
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

    private SolarXDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;
        return new SolarXDbContext(options);
    }

    private async Task<(Guid PlantId, Guid InverterId, Guid PanelId)> SeedPlantInverterPanelAsync()
    {
        await using var dbContext = CreateDbContext();
        var now = DateTimeOffset.UtcNow;
        var plant = new Plant
        {
            Id = Guid.NewGuid(),
            WorkspaceId = _workspaceId,
            Name = "Plant 4135001",
            Slug = $"plant-4135001-{Guid.NewGuid():N}",
            IsDemo = false,
            CreatedAt = now,
            CreatedByUserId = _userId,
        };
        var inverter = new Inverter
        {
            Id = Guid.NewGuid(),
            PlantId = plant.Id,
            SourceKey = "INV-01",
            Name = "Inverter INV-01",
            CreatedAt = now,
            CreatedByUserId = _userId,
        };
        var panel = new Panel
        {
            Id = Guid.NewGuid(),
            InverterId = inverter.Id,
            Name = "Panel INV-01",
            PanelCount = 1,
            CreatedAt = now,
            CreatedByUserId = _userId,
        };
        dbContext.Plants.Add(plant);
        dbContext.Inverters.Add(inverter);
        dbContext.Panels.Add(panel);
        await dbContext.SaveChangesAsync();
        return (plant.Id, inverter.Id, panel.Id);
    }

    [Fact]
    public async Task Analytics_EmptyWorkspace_ReturnsZerosAndEmptyArrays_Not404()
    {
        foreach (var path in new[]
        {
            "/api/v2/analytics/kpis",
            "/api/v2/analytics/soiling-trend",
            "/api/v2/analytics/distribution?feature=irradiation",
            "/api/v2/analytics/quartiles?features=irradiation",
            "/api/v2/analytics/correlation?features=irradiation",
            "/api/v2/analytics/scatter?x=irradiation&y=acPower",
        })
        {
            var response = await _client.GetAsync(path);
            response.StatusCode.Should().Be(HttpStatusCode.OK, $"{path} should return an empty analytics result");

            if (path == "/api/v2/analytics/quartiles?features=irradiation")
            {
                var quartiles = await response.Content.ReadFromJsonAsync<JsonElement>();
                var series = quartiles.GetProperty("series");
                series.GetArrayLength().Should().Be(1);
                var irradiation = series[0];
                irradiation.GetProperty("feature").GetString().Should().Be("irradiation");
                irradiation.GetProperty("min").GetDouble().Should().Be(0);
                irradiation.GetProperty("q1").GetDouble().Should().Be(0);
                irradiation.GetProperty("median").GetDouble().Should().Be(0);
                irradiation.GetProperty("q3").GetDouble().Should().Be(0);
                irradiation.GetProperty("max").GetDouble().Should().Be(0);
                irradiation.GetProperty("outliers").GetArrayLength().Should().Be(0);
            }
        }
    }

    [Fact]
    public async Task Quartiles_WithReadingsOutsideRequestedRange_ReturnsEmptySeries()
    {
        var (plantId, _, _) = await SeedPlantInverterPanelAsync();
        await using (var dbContext = CreateDbContext())
        {
            var now = DateTimeOffset.UtcNow;
            dbContext.Readings.Add(new Reading
            {
                Id = Guid.NewGuid(),
                PlantId = plantId,
                SourceKey = "INV-01",
                Timestamp = now,
                AcPowerKw = 123,
                Irradiation = 0.75,
                AmbientTemperature = 25,
                ModuleTemperature = 40,
                RelativeHumidity = 50,
                CloudCover = 10,
                WindSpeed = 5,
                CreatedAt = now,
                CreatedByUserId = _userId,
            });
            await dbContext.SaveChangesAsync();
        }

        var response = await _client.GetAsync(
            "/api/v2/analytics/quartiles?from=2000-01-01&to=2000-01-02&features=irradiation,moduleTemperature");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var series = body.GetProperty("series");
        series.GetArrayLength().Should().Be(2);
        foreach (var item in series.EnumerateArray())
        {
            item.GetProperty("min").GetDouble().Should().Be(0);
            item.GetProperty("q1").GetDouble().Should().Be(0);
            item.GetProperty("median").GetDouble().Should().Be(0);
            item.GetProperty("q3").GetDouble().Should().Be(0);
            item.GetProperty("max").GetDouble().Should().Be(0);
            item.GetProperty("outliers").GetArrayLength().Should().Be(0);
        }
    }

    [Fact]
    public async Task Analytics_Kpis_KnownFixture_HandComputedSoilingRatio()
    {
        var (_, inverterId, panelId) = await SeedPlantInverterPanelAsync();

        // One panel, two days. Every daytime reading at PR = 0.92 (8 % soiling),
        // safely below the cleaning threshold (1 - 0.90 = 0.10). expected_kwh =
        // 1000, actual_kwh = 920 per day.
        await using var dbContext = CreateDbContext();
        var now = DateTimeOffset.UtcNow;
        for (var day = 0; day < 2; day++)
        {
            dbContext.DailyPanelSoilings.Add(new DailyPanelSoiling
            {
                WorkspaceId = _workspaceId,
                PanelId = panelId,
                InverterId = inverterId,
                Date = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(day),
                Readings = 96,
                ExpectedKwh = 1000,
                ActualKwh = 920,
                Pr = 0.92,
                SoilingRatio = 0.08,
                Confidence = 0.9,
                Suspect = false,
                ComputedAt = now,
            });
        }
        await dbContext.SaveChangesAsync();

        var kpis = await GetJson<JsonElement>("/api/v2/analytics/kpis");
        kpis.GetProperty("totalPanels").GetInt32().Should().Be(1);
        // averageSoilingRatio = mean(0.08, 0.08) = 0.08 — the hand-computed fixture.
        kpis.GetProperty("averageSoilingRatio").GetDouble().Should().BeApproximately(0.08, 1e-9);
        kpis.GetProperty("fleetPerformanceRatio").GetDouble().Should().BeApproximately(0.92, 1e-9);
        kpis.GetProperty("panelsRequiringCleaning").GetInt32().Should().Be(0); // 0.08 is not > 0.10
    }

    [Fact]
    public async Task Analytics_Correlation_Symmetric_OneDiagonal()
    {
        var (plantId, _, _) = await SeedPlantInverterPanelAsync();

        // Perfectly correlated: acPower = 100 * irradiation. Readings ordered by
        // timestamp; Pearson(irradiation, acPower) = 1.
        //
        // Use explicit from/to dates so the test does not depend on wall-clock
        // time: the default window is [UtcNow-29d, UtcNow], and near UTC
        // midnight some seeded readings fall on the next UTC day, outside the
        // window, leaving too few points for a meaningful correlation.
        await using var dbContext = CreateDbContext();
        var now = DateTimeOffset.UtcNow;
        var fromDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1));
        var toDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1));
        for (var i = 0; i < 5; i++)
        {
            dbContext.Readings.Add(new Reading
            {
                Id = Guid.NewGuid(),
                PlantId = plantId,
                SourceKey = "INV-01",
                Timestamp = now.AddMinutes(15 * i),
                AcPowerKw = 100 * (0.1 * i),
                Irradiation = 0.1 * i,
                AmbientTemperature = 30,
                ModuleTemperature = 55,
                RelativeHumidity = 50,
                CloudCover = 35,
                WindSpeed = 10,
                CreatedAt = now,
                CreatedByUserId = _userId,
            });
        }
        await dbContext.SaveChangesAsync();

        var matrix = await GetJson<JsonElement>(
            $"/api/v2/analytics/correlation?features=irradiation,acPower&from={fromDate:yyyy-MM-dd}&to={toDate:yyyy-MM-dd}");
        var features = matrix.GetProperty("features").EnumerateArray().Select(e => e.GetString()!).ToList();
        features.Should().Equal(["irradiation", "acPower"]);
        var mat = matrix.GetProperty("matrix");
        mat.GetArrayLength().Should().Be(2);
        mat[0][0].GetDouble().Should().Be(1.0);
        mat[1][1].GetDouble().Should().Be(1.0);
        mat[0][1].GetDouble().Should().BeApproximately(1.0, 1e-6);
        mat[1][0].GetDouble().Should().BeApproximately(1.0, 1e-6);
    }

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
