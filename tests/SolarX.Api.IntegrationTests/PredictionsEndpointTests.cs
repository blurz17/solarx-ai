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

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IAiInferenceClient>();
            services.AddSingleton<IAiInferenceClient>(new FakeInferenceClient());
        });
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
}

public sealed class PredictionsEndpointTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task PostPrediction_ReturnsCamelCaseContract()
    {
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v2/predictions", new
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
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v2/predictions", new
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
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v2/health");

        response.StatusCode.Should().Be(HttpStatusCode.OK);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        json.RootElement.GetProperty("modelsLoaded").GetBoolean().Should().BeTrue();
        json.RootElement.GetProperty("algorithmsAvailable").GetArrayLength().Should().Be(4);
    }
}
