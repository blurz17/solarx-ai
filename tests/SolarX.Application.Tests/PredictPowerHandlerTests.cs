using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Predictions;
using SolarX.Domain.Weather;

namespace SolarX.Application.Tests;

public sealed class PredictPowerHandlerTests
{
    private static WeatherFeatures Weather() => new()
    {
        Irradiation = 0.75,
        AmbientTemperature = 31,
        ModuleTemperature = 48,
        RelativeHumidity = 40,
        CloudCover = 25,
        WindSpeed = 10,
        Hour = 12,
    };

    [Fact]
    public async Task HandleAsync_MapsPredictionsAndDerivedFeatures()
    {
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult(
                [790.0],
                new Dictionary<string, IReadOnlyList<double>>
                {
                    ["Gradient Boosting"] = [790.0],
                    ["XGBoost"] = [807.05],
                    ["Random Forest"] = [808.01],
                    ["Linear Regression"] = [816.58],
                }));

        var handler = new PredictPowerHandler(client);

        var result = await handler.HandleAsync(
            new PredictPowerQuery(Weather(), "gradient-boosting", 3));

        result.IsSuccess.Should().BeTrue();
        result.Value.PerInverterKw.Should().Be(790.0);
        result.Value.StationTotalKw.Should().Be(2370.0);
        result.Value.Models.Should().HaveCount(4);
        result.Value.Models[1].Algorithm.Should().Be("xgboost");
        result.Value.Derived.TempDiff.Should().Be(17.0);
        result.Value.Derived.HourCos.Should().Be(-1.0);
    }

    [Fact]
    public async Task HandleAsync_ClipsNegativePredictionsAtNight()
    {
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult(
                [-5.0],
                new Dictionary<string, IReadOnlyList<double>> { ["Gradient Boosting"] = [-5.0] }));

        var handler = new PredictPowerHandler(client);
        var weather = Weather() with { Irradiation = 0.0 };

        var result = await handler.HandleAsync(new PredictPowerQuery(weather, null, 1));

        result.IsSuccess.Should().BeTrue();
        result.Value.PerInverterKw.Should().Be(0.0);
        result.Value.StationTotalKw.Should().Be(0.0);
    }

    [Fact]
    public async Task HandleAsync_RejectsUnknownAlgorithm()
    {
        var handler = new PredictPowerHandler(Substitute.For<IAiInferenceClient>());

        var result = await handler.HandleAsync(new PredictPowerQuery(Weather(), "unknown", 1));

        result.IsSuccess.Should().BeFalse();
        result.Error!.ValidationErrors.Should().ContainKey("algorithm");
    }
}
