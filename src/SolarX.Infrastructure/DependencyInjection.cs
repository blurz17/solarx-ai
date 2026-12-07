using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using SolarX.Application.Abstractions;
using SolarX.Infrastructure.Ai;
using SolarX.Infrastructure.Csv;
using SolarX.Infrastructure.Data;
using SolarX.Infrastructure.Time;
using SolarX.Infrastructure.Weather;

namespace SolarX.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        services.Configure<AiServiceOptions>(configuration.GetSection("AiService"));
        services.Configure<DataOptions>(configuration.GetSection("Data"));

        services.AddSingleton<IClock, SystemClock>();

        services
            .AddHttpClient<IAiInferenceClient, PythonAiInferenceClient>((sp, http) =>
            {
                var options = sp.GetRequiredService<IOptions<AiServiceOptions>>().Value;
                http.BaseAddress = new Uri(options.BaseUrl);
            })
            .AddStandardResilienceHandler();

        services
            .AddHttpClient<OpenMeteoClient>(http =>
            {
                http.BaseAddress = new Uri("https://api.open-meteo.com/");
                http.Timeout = TimeSpan.FromSeconds(20);
            })
            .AddStandardResilienceHandler();

        services.AddScoped<IForecastWeatherClient>(sp => sp.GetRequiredService<OpenMeteoClient>());
        services.AddScoped<ICsvAuditReader, CsvAuditReader>();
        services.AddScoped<IDemoDatasetReader, LocalDemoDatasetReader>();

        return services;
    }
}
