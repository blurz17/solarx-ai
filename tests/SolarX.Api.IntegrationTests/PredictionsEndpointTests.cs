using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SolarX.Application.Abstractions;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class PredictionsEndpointTests(PostgresServerFixture server) : IAsyncLifetime
{
    private const string SigningKey = "integration-test-signing-key-0123456789abcdef";

    private PostgresTestDatabase _database = null!;
    private HttpClient _client = null!;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);

        var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("ConnectionStrings:SolarX", _database.ConnectionString);
            builder.UseSetting("Jwt:SigningKey", SigningKey);

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IAiInferenceClient>();
                services.AddSingleton<IAiInferenceClient>(new FakeInferenceClient());
            });
        });

        _client = factory.CreateClient();
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();
        await _database.DisposeAsync();
    }

    private sealed class FakeInferenceClient : IAiInferenceClient
    {
        public Task<AiInferenceResult> InferAsync(
            AiInferenceRequest request,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new AiInferenceResult(
                [790.0],
                new Dictionary<string, IReadOnlyList<double>>
                {
                    ["Gradient Boosting"] = [790.0],
                    ["XGBoost"] = [807.05],
                    ["Random Forest"] = [808.01],
                    ["Linear Regression"] = [816.58],
                }));

        public Task<IReadOnlyList<string>> GetLoadedAlgorithmsAsync(
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<string>>(
                ["Gradient Boosting", "XGBoost", "Random Forest", "Linear Regression"]);
    }

    [Fact]
    public async Task PostPrediction_ReturnsCamelCaseContract()
    {
        var response = await _client.PostAsJsonAsync("/api/v2/predictions", new
        {
            weather = new
            {
                irradiation = 0.75,
                ambientTemperature = 31,
                moduleTemperature = 48,
                relativeHumidity = 40,
                cloudCover = 25,
                windSpeed = 10,
                hour = 12,
            },
            algorithm = "gradient-boosting",
            inverterCount = 3,
        });

        response.StatusCode.Should().Be(HttpStatusCode.OK);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = json.RootElement;
        root.GetProperty("algorithm").GetString().Should().Be("gradient-boosting");
        root.GetProperty("perInverterKw").GetDouble().Should().Be(790);
        root.GetProperty("stationTotalKw").GetDouble().Should().Be(2370);
        root.GetProperty("models").GetArrayLength().Should().Be(4);
        root.GetProperty("derived").GetProperty("tempDiff").GetDouble().Should().Be(17);
    }

    [Fact]
    public async Task PostPrediction_ReturnsProblemDetails_ForInvalidInput()
    {
        var response = await _client.PostAsJsonAsync("/api/v2/predictions", new
        {
            weather = new
            {
                irradiation = 2.0,
                ambientTemperature = 31,
                relativeHumidity = 40,
                cloudCover = 25,
                windSpeed = 10,
                hour = 12,
            },
            algorithm = "gradient-boosting",
            inverterCount = 1,
        });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        json.RootElement.TryGetProperty("errors", out var errors).Should().BeTrue();
        errors.EnumerateObject().Should().NotBeEmpty();
    }

    [Fact]
    public async Task Health_ReportsLoadedModels()
    {
        var response = await _client.GetAsync("/api/v2/health");

        response.StatusCode.Should().Be(HttpStatusCode.OK);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        json.RootElement.GetProperty("modelsLoaded").GetBoolean().Should().BeTrue();
        json.RootElement.GetProperty("algorithmsAvailable").GetArrayLength().Should().Be(4);
    }
}
