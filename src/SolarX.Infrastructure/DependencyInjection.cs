using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Http.Resilience;
using Microsoft.Extensions.Options;
using Polly;
using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Application.Datasets;
using SolarX.Application.Recommendations;
using SolarX.Application.Workspaces;
using SolarX.Infrastructure.Ai;
using SolarX.Infrastructure.Auth;
using SolarX.Infrastructure.Csv;
using SolarX.Infrastructure.BackgroundServices;
using SolarX.Infrastructure.Data;
using SolarX.Infrastructure.Persistence;
using SolarX.Infrastructure.Persistence.Repositories;
using SolarX.Infrastructure.Time;
using SolarX.Infrastructure.Weather;

namespace SolarX.Infrastructure;

public static class DependencyInjection
{
    private const string LocalDatabaseFallback =
        "Host=127.0.0.1;Port=5432;Database=solarx;Username=postgres;Password=postgres";

    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        services.Configure<AiServiceOptions>(configuration.GetSection("AiService"));
        services.Configure<DataOptions>(configuration.GetSection("Data"));

        var connectionString = configuration.GetConnectionString("SolarX");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            if (environment.IsProduction())
            {
                throw new InvalidOperationException(
                    "ConnectionStrings:SolarX is required outside the Development environment.");
            }

            connectionString = LocalDatabaseFallback;
        }

        services.AddDbContext<SolarXDbContext>(options => options.UseNpgsql(connectionString));
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<IWorkspaceRepository, WorkspaceRepository>();
        services.AddScoped<IPlantRepository, PlantRepository>();
        services.AddScoped<IInverterRepository, InverterRepository>();
        services.AddScoped<IDatasetRepository, DatasetRepository>();
        services.AddScoped<IAuditRepository, AuditRepository>();
        services.AddScoped<IReadingRepository, ReadingRepository>();
        services.AddScoped<IPredictionRepository, PredictionRepository>();
        services.AddScoped<ILossAssessmentRepository, LossAssessmentRepository>();
        services.AddScoped<IUserSettingRepository, UserSettingRepository>();
        services.AddScoped<IWorkspaceSettingRepository, WorkspaceSettingRepository>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IDailyPanelSoilingRepository, DailyPanelSoilingRepository>();
        services.AddScoped<IPanelCleaningEventRepository, PanelCleaningEventRepository>();
        services.AddScoped<WorkspaceHandler>();
        services.AddSingleton<IPasswordHasher, IdentityPasswordHasher>();

        services.AddSingleton<IRateLimitStore, InMemoryRateLimitStore>();
        services.Configure<RateLimitingOptions>(configuration.GetSection("RateLimiting"));
        services.Configure<CleaningOptions>(configuration.GetSection("Cleaning"));

        services.Configure<JwtOptions>(configuration.GetSection("Jwt"));
        services.AddSingleton<IAccessTokenIssuer>(serviceProvider =>
        {
            var options = serviceProvider.GetRequiredService<IOptions<JwtOptions>>().Value;
            var signingKey = JwtSigningKey.Resolve(options, environment);

            return new JwtAccessTokenIssuer(
                options,
                signingKey,
                serviceProvider.GetRequiredService<IClock>());
        });

        services.AddSingleton<IClock, SystemClock>();

        services
            .AddHttpClient<IAiInferenceClient, PythonAiInferenceClient>((sp, http) =>
            {
                var options = sp.GetRequiredService<IOptions<AiServiceOptions>>().Value;
                http.BaseAddress = new Uri(options.BaseUrl);

                // The resilience pipeline owns the per-attempt budget. Keeping the
                // HttpClient timeout infinite prevents it from also capping the
                // single retry inside one shared deadline.
                http.Timeout = Timeout.InfiniteTimeSpan;
            })
            .AddResilienceHandler("python-ai", (builder, context) =>
            {
                var options = context.ServiceProvider
                    .GetRequiredService<IOptions<AiServiceOptions>>()
                    .Value;

                builder.AddRetry(new HttpRetryStrategyOptions
                {
                    MaxRetryAttempts = 1,
                    Delay = TimeSpan.FromMilliseconds(200),
                    BackoffType = DelayBackoffType.Constant,
                    UseJitter = false,
                });

                // Added after retry, so each attempt gets its own timeout window.
                builder.AddTimeout(TimeSpan.FromSeconds(options.TimeoutSeconds));
            });

        services
            .AddHttpClient<OpenMeteoClient>(http =>
            {
                http.BaseAddress = new Uri("https://api.open-meteo.com/");
                http.Timeout = TimeSpan.FromSeconds(5);
                http.DefaultRequestHeaders.UserAgent.ParseAdd("SolarX-AI/2.0 (https://github.com/blurz17/solarx-ai)");
            });

        services.AddScoped<IForecastWeatherClient>(sp => sp.GetRequiredService<OpenMeteoClient>());
        services.AddScoped<ICsvAuditReader, CsvAuditReader>();
        services.AddScoped<IDemoDatasetReader, LocalDemoDatasetReader>();
        services.AddScoped<IDemoSeeder, DemoSeeder>();
        services.AddScoped<IFileStore, LocalFileStore>();

        services.AddSingleton<DatasetProcessingQueue>();
        services.AddHostedService<DatasetProcessingWorker>();

        return services;
    }
}
