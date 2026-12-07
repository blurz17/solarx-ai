using FluentValidation;
using SolarX.Domain.Prediction;
using SolarX.Domain.Weather;

namespace SolarX.Application.Validators;

public sealed class WeatherFeaturesValidator : AbstractValidator<WeatherFeatures>
{
    public WeatherFeaturesValidator()
    {
        RuleFor(x => x.Irradiation)
            .InclusiveBetween(0.0, 1.5)
            .WithMessage("Must be between 0 and 1.5 kW/m².");

        RuleFor(x => x.AmbientTemperature)
            .InclusiveBetween(-10.0, 55.0)
            .WithMessage("Must be between -10 and 55 °C.");

        RuleFor(x => x.ModuleTemperature)
            .InclusiveBetween(-10.0, 85.0)
            .When(x => x.ModuleTemperature.HasValue)
            .WithMessage("Must be between -10 and 85 °C.");

        RuleFor(x => x.RelativeHumidity)
            .InclusiveBetween(0.0, 100.0)
            .WithMessage("Must be between 0 and 100%.");

        RuleFor(x => x.CloudCover)
            .InclusiveBetween(0.0, 100.0)
            .WithMessage("Must be between 0 and 100%.");

        RuleFor(x => x.WindSpeed)
            .InclusiveBetween(0.0, 60.0)
            .WithMessage("Must be between 0 and 60.");

        RuleFor(x => x.Hour)
            .InclusiveBetween(0, 23)
            .WithMessage("Must be between 0 and 23.");
    }
}

internal static class AlgorithmValidator
{
    public static IRuleBuilderOptions<T, string?> MustBeKnownAlgorithm<T>(this IRuleBuilder<T, string?> rule) =>
        rule.Must(id => string.IsNullOrWhiteSpace(id) || ModelCatalog.FindById(id) is not null)
            .WithMessage("Unknown algorithm. Use gradient-boosting, xgboost, random-forest or linear-regression.");
}
