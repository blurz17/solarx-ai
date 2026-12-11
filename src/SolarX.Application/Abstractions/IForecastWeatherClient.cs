using SolarX.Domain.Forecasting;

namespace SolarX.Application.Abstractions;

public interface IForecastWeatherClient
{
    Task<ForecastWeather> GetForecastAsync(
        double latitude,
        double longitude,
        int days,
        CancellationToken cancellationToken = default);
}
