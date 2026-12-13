using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Application.Audits;
using SolarX.Application.Auth;
using SolarX.Application.Datasets;
using SolarX.Application.Forecasting;
using SolarX.Application.Loss;
using SolarX.Application.Models;
using SolarX.Application.Predictions;
using SolarX.Application.Recommendations;
using SolarX.Application.Settings;
using SolarX.Application.Validators;

namespace SolarX.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<PredictPowerHandler>();
        services.AddScoped<AssessLossHandler>();
        services.AddScoped<FleetAuditRunner>();
        services.AddScoped<DemoAuditHandler>();
        services.AddScoped<GetForecastHandler>();
        services.AddScoped<GetModelsHandler>();
        services.AddScoped<RegisterHandler>();
        services.AddScoped<LoginHandler>();
        services.AddScoped<RefreshSessionHandler>();
        services.AddScoped<LogoutHandler>();
        services.AddScoped<GetCurrentUserHandler>();
        services.AddScoped<ResetPasswordHandler>();
        services.AddScoped<ChangePasswordHandler>();
        services.AddScoped<GetProfileHandler>();
        services.AddScoped<UpdateProfileHandler>();
        services.AddScoped<UploadDatasetHandler>();
        services.AddScoped<GetDatasetHandler>();
        services.AddScoped<GetDatasetPreviewHandler>();
        services.AddScoped<ProcessDatasetHandler>();
        services.AddScoped<ListDatasetsHandler>();
        services.AddScoped<DeleteDatasetHandler>();
        services.AddScoped<ReprocessDatasetHandler>();
        services.AddScoped<GetDatasetAuditHandler>();
        services.AddScoped<IDatasetValidationService, DatasetValidationService>();

        services.AddScoped<GetKpisHandler>();
        services.AddScoped<GetProcessedDatasetDateRangeHandler>();
        services.AddScoped<GetSoilingTrendHandler>();
        services.AddScoped<GetDistributionHandler>();
        services.AddScoped<GetQuartilesHandler>();
        services.AddScoped<GetCorrelationHandler>();
        services.AddScoped<GetScatterHandler>();
        services.AddScoped<GetWorkspaceModelHandler>();
        services.AddScoped<SetWorkspaceModelHandler>();
        services.AddScoped<GetWorkspaceEvaluationHandler>();
        services.AddScoped<GetCleaningRecommendationsHandler>();
        services.AddScoped<AcknowledgeCleaningHandler>();
        services.AddScoped<GetCleaningHistoryHandler>();

        services.AddValidatorsFromAssemblyContaining<PredictPowerQueryValidator>();
        return services;
    }
}
