using FluentAssertions;
using SolarX.Domain.Forecasting;
using SolarX.Domain.Weather;

namespace SolarX.Domain.Tests;

public sealed class WeatherAndForecastTests
{
    [Fact]
    public void EngineeredFeatures_EstimatesModuleTemperature_WhenOmitted()
    {
        var weather = new WeatherFeatures
        {
            Irradiation = 0.75,
            AmbientTemperature = 31,
            ModuleTemperature = null,
            RelativeHumidity = 40,
            CloudCover = 25,
            WindSpeed = 10,
            Hour = 12,
        };

        var features = EngineeredFeatures.FromWeather(weather);

        features.ModuleTemperature.Should().Be(49.75);
        features.TempDiff.Should().Be(18.75);
        features.HourSin.Should().BeApproximately(0.0, 1e-12);
        features.HourCos.Should().BeApproximately(-1.0, 1e-12);
    }

    [Fact]
    public void EngineeredFeatures_UsesProvidedModuleTemperature()
    {
        var weather = new WeatherFeatures
        {
            Irradiation = 0.75,
            AmbientTemperature = 31,
            ModuleTemperature = 48,
            RelativeHumidity = 40,
            CloudCover = 25,
            WindSpeed = 10,
            Hour = 6,
        };

        var features = EngineeredFeatures.FromWeather(weather);

        features.ModuleTemperature.Should().Be(48);
        features.TempDiff.Should().Be(17);
        features.HourSin.Should().BeApproximately(1.0, 1e-12);
        features.HourCos.Should().BeApproximately(0.0, 1e-12);
    }

    [Fact]
    public void ClearSkyFallback_StartsTomorrow_AndProducesDaylightCurve()
    {
        var now = new DateTime(2026, 12, 8, 15, 30, 0);
        var forecast = ClearSkyFallback.Generate(now, days: 2);

        forecast.Source.Should().Be("clear-sky-fallback");
        forecast.Timezone.Should().Be("Local");
        forecast.Points.Should().HaveCount(48);
        forecast.Points[0].Time.Should().Be(new DateTime(2026, 12, 9, 0, 0, 0));
        forecast.Points[0].ShortwaveRadiationWm2.Should().Be(0);

        var noon = forecast.Points.Single(p => p.Time == new DateTime(2026, 12, 9, 12, 0, 0));
        noon.ShortwaveRadiationWm2.Should().Be(850);
        noon.Irradiation.Should().BeApproximately(0.85, 1e-12);
    }
}
