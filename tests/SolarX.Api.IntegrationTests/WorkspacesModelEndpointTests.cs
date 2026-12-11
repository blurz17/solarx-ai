using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SolarX.Domain.Datasets;
using SolarX.Domain.Identity;
using SolarX.Domain.Loss;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class WorkspacesModelEndpointTests(PostgresServerFixture server) : IAsyncLifetime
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
            new { email = "model@solarx.demo", password = "SolarX-Demo-2026", displayName = "Model User" });
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        var loginResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "model@solarx.demo", password = "SolarX-Demo-2026", rememberMe = false });
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var loginBody = await loginResponse.Content.ReadFromJsonAsync<JsonElement>();
        var userBody = loginBody.GetProperty("user");
        _userId = userBody.GetProperty("userId").GetGuid();
        _workspaceId = userBody.GetProperty("workspaceId").GetGuid();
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
    public async Task Model_Get_NotConfigured_ReturnsDefaultAndConfiguredFalse_200()
    {
        var model = await GetJson<JsonElement>("/api/v2/workspaces/current/model");
        model.GetProperty("activeModelId").GetString().Should().Be("gradient-boosting");
        model.GetProperty("configured").GetBoolean().Should().BeFalse();
        model.GetProperty("updatedAt").ValueKind.Should().Be(JsonValueKind.Null);
    }

    [Fact]
    public async Task Model_Put_ValidModel_ThenGet_ReturnsConfigured_200()
    {
        var put = await _client.PutAsJsonAsync("/api/v2/workspaces/current/model", new { modelId = "xgboost" });
        put.StatusCode.Should().Be(HttpStatusCode.OK);
        var putBody = await put.Content.ReadFromJsonAsync<JsonElement>();
        putBody.GetProperty("activeModelId").GetString().Should().Be("xgboost");
        putBody.GetProperty("configured").GetBoolean().Should().BeTrue();
        putBody.GetProperty("updatedAt").ValueKind.Should().Be(JsonValueKind.String);

        var get = await GetJson<JsonElement>("/api/v2/workspaces/current/model");
        get.GetProperty("activeModelId").GetString().Should().Be("xgboost");
        get.GetProperty("configured").GetBoolean().Should().BeTrue();
    }

    [Fact]
    public async Task Model_Put_UnknownModel_Returns400()
    {
        var response = await _client.PutAsJsonAsync("/api/v2/workspaces/current/model", new { modelId = "bogus-algorithm" });
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var body = await response.Content.ReadAsStringAsync();
        body.Should().Contain("unknown_model");
    }

    [Fact]
    public async Task Model_WithoutToken_Returns401()
    {
        using var anonymous = _factory.CreateClient();
        (await anonymous.GetAsync("/api/v2/workspaces/current/model")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await anonymous.PutAsJsonAsync("/api/v2/workspaces/current/model", new { modelId = "xgboost" }))
            .StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Evaluation_EmptyWorkspace_ReturnsStructureWithNullDatasetAndMetrics_200()
    {
        var evaluation = await GetJson<JsonElement>("/api/v2/workspaces/current/evaluation");
        evaluation.GetProperty("activeModelId").GetString().Should().Be("gradient-boosting");
        evaluation.GetProperty("dataset").ValueKind.Should().Be(JsonValueKind.Null);
        evaluation.GetProperty("metrics").ValueKind.Should().Be(JsonValueKind.Null);

        var benchmarks = evaluation.GetProperty("benchmarks");
        benchmarks.ValueKind.Should().Be(JsonValueKind.Array);
        benchmarks.EnumerateArray().Count().Should().Be(4);
        var active = benchmarks.EnumerateArray().First(b => b.GetProperty("isActive").GetBoolean());
        active.GetProperty("algorithm").GetString().Should().Be("gradient-boosting");

        var importances = evaluation.GetProperty("featureImportances");
        importances.ValueKind.Should().Be(JsonValueKind.Array);
        importances.EnumerateArray().Count().Should().BeGreaterThan(0);
    }

    [Fact]
    public async Task Evaluation_WithProcessedDataset_ReturnsDatasetAndMetrics_200()
    {
        await using var dbContext = CreateDbContext();
        var now = DateTimeOffset.UtcNow;

        // A processed dataset owned by the workspace.
        var datasetId = Guid.NewGuid();
        dbContext.Datasets.Add(new Dataset
        {
            Id = datasetId,
            WorkspaceId = _workspaceId,
            Name = "processed.csv",
            Algorithm = "xgboost",
            Status = "processed",
            RowCount = 120,
            Checksum = "abc",
            BlobPath = "blobs/processed.csv",
            ByteSize = 1024,
            Progress = 1.0,
            CreatedAt = now.AddDays(-5),
            ProcessedAt = now.AddDays(-1),
            CreatedByUserId = _userId,
        });

        // Two loss assessments within the evaluation window.
        dbContext.LossAssessments.Add(new StoredLossAssessment
        {
            Id = Guid.NewGuid(),
            UserId = _userId,
            WorkspaceId = _workspaceId,
            Algorithm = "xgboost",
            ActualKw = 100,
            ExpectedKw = 120,
            RequestPayload = "{}",
            ResponsePayload = "{}",
            CreatedAt = now.AddDays(-2),
        });
        dbContext.LossAssessments.Add(new StoredLossAssessment
        {
            Id = Guid.NewGuid(),
            UserId = _userId,
            WorkspaceId = _workspaceId,
            Algorithm = "xgboost",
            ActualKw = 90,
            ExpectedKw = 100,
            RequestPayload = "{}",
            ResponsePayload = "{}",
            CreatedAt = now.AddDays(-1),
        });
        await dbContext.SaveChangesAsync();

        var evaluation = await GetJson<JsonElement>("/api/v2/workspaces/current/evaluation");
        evaluation.GetProperty("activeModelId").GetString().Should().Be("gradient-boosting"); // not configured yet

        var dataset = evaluation.GetProperty("dataset");
        dataset.ValueKind.Should().Be(JsonValueKind.Object);
        dataset.GetProperty("datasetId").GetString().Should().Be(datasetId.ToString());
        dataset.GetProperty("rows").GetInt32().Should().Be(120);

        var metrics = evaluation.GetProperty("metrics");
        metrics.ValueKind.Should().Be(JsonValueKind.Object);
        metrics.GetProperty("samples").GetInt32().Should().Be(2);
        metrics.GetProperty("mae").GetDouble().Should().BeApproximately(15.0, 1e-9);
        metrics.GetProperty("rmse").GetDouble().Should().BeApproximately(Math.Sqrt(250.0), 1e-9);
    }

    [Fact]
    public async Task Evaluation_WithoutToken_Returns401()
    {
        using var anonymous = _factory.CreateClient();
        (await anonymous.GetAsync("/api/v2/workspaces/current/evaluation")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    // NOTE: the "workspace not found" 404 branch is unreachable through the public
    // API: registration always creates a workspace and login requires one.

    private SolarXDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;
        return new SolarXDbContext(options);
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
