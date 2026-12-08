using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Forecasting;
using SolarX.Domain.Forecasting;

namespace SolarX.Application.Tests;

public sealed class GetForecastHandlerTests
{
    [Fact]
    public async Task HandleAsync_BuildsHourlyAndDailyForecast()
    {
        var weatherClient = Substitute.For<IForecastWeatherClient>();
        var inferenceClient = Substitute.For<IAiInferenceClient>();

        var points = new[]
        {
            new ForecastWeatherPoint(
                new DateTime(2026, 12, 9, 12, 0, 0),
                ShortwaveRadiationWm2: 800,
                AmbientTemperatureC: 30,
                RelativeHumidity: 40,
                CloudCover: 20,
                WindSpeed: 10),
            new ForecastWeatherPoint(
                new DateTime(2026, 12, 9, 0, 0, 0),
                ShortwaveRadiationWm2: 0,
                AmbientTemperatureC: 22,
                RelativeHumidity: 70,
                CloudCover: 30,
                WindSpeed: 8),
        };

        weatherClient
            .GetForecastAsync(Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(new ForecastWeather("open-meteo", "Asia/Kolkata", points));

        inferenceClient
            .InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([500.0, 100.0], new Dictionary<string, IReadOnlyList<double>>()));

        var handler = new GetForecastHandler(weatherClient, inferenceClient);

        var result = await handler.HandleAsync(
            new GetForecastQuery(12.97, 77.59, 1, 2, "gradient-boosting"));

        result.IsSuccess.Should().BeTrue();
        var forecast = result.Value;

        forecast.Source.Should().Be("open-meteo");
        forecast.Hourly.Should().HaveCount(2);
        forecast.Hourly[0].PredictedPerInverterKw.Should().Be(500);
        forecast.Hourly[0].PredictedStationTotalKw.Should().Be(1000);
        forecast.Hourly[1].PredictedPerInverterKw.Should().Be(0);
        forecast.Hourly[1].PredictedStationTotalKw.Should().Be(0);

        forecast.Daily.Should().HaveCount(1);
        forecast.Daily[0].PeakStationKw.Should().Be(1000);
        forecast.Daily[0].TotalEnergyKwh.Should().Be(1000);
        forecast.Daily[0].PeakHour.Should().Be("12:00");
        forecast.Daily[0].AverageCloudCover.Should().Be(25);
    }

    [Fact]
    public async Task HandleAsync_SumsDailyEnergyAndPicksThePeakHour()
    {
        var weatherClient = Substitute.For<IForecastWeatherClient>();
        var inferenceClient = Substitute.For<IAiInferenceClient>();

        var points = new[]
        {
            new ForecastWeatherPoint(
                new DateTime(2026, 12, 9, 8, 0, 0),
                ShortwaveRadiationWm2: 500,
                AmbientTemperatureC: 26,
                RelativeHumidity: 50,
                CloudCover: 10,
                WindSpeed: 8),
            new ForecastWeatherPoint(
                new DateTime(2026, 12, 9, 12, 0, 0),
                ShortwaveRadiationWm2: 800,
                AmbientTemperatureC: 31,
                RelativeHumidity: 40,
                CloudCover: 20,
                WindSpeed: 10),
            new ForecastWeatherPoint(
                new DateTime(2026, 12, 9, 16, 0, 0),
                ShortwaveRadiationWm2: 300,
                AmbientTemperatureC: 28,
                RelativeHumidity: 45,
                CloudCover: 30,
                WindSpeed: 9),
        };

        weatherClient
            .GetForecastAsync(Arg.Any<double>(), Arg.Any<double>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(new ForecastWeather("open-meteo", "Asia/Kolkata", points));

        inferenceClient
            .InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([200.0, 600.0, 100.0], new Dictionary<string, IReadOnlyList<double>>()));

        var handler = new GetForecastHandler(weatherClient, inferenceClient);

        var result = await handler.HandleAsync(
            new GetForecastQuery(12.97, 77.59, 1, 3, "gradient-boosting"));

        result.IsSuccess.Should().BeTrue();
        var daily = result.Value.Daily.Single();

        daily.Date.Should().Be("2026-12-09");
        daily.PeakStationKw.Should().Be(1800);
        daily.TotalEnergyKwh.Should().Be(2700);
        daily.PeakHour.Should().Be("12:00");
        daily.AverageCloudCover.Should().Be(20);
        daily.MaxTemperatureC.Should().Be(31);
        result.Value.Hourly.Should().HaveCount(3);
    }
}
