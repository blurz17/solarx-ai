using FluentValidation;
using SolarX.Application.Forecasting;
using SolarX.Application.Loss;
using SolarX.Application.Models;
using SolarX.Application.Predictions;
using SolarX.Application.Settings;

namespace SolarX.Application.Validators;

public sealed class PredictPowerQueryValidator : AbstractValidator<PredictPowerQuery>
{
    public PredictPowerQueryValidator()
    {
        RuleFor(x => x.Weather).NotNull().SetValidator(new WeatherFeaturesValidator());
        RuleFor(x => x.InverterCount).InclusiveBetween(1, 500);
        RuleFor(x => x.Algorithm).MustBeKnownAlgorithm();
    }
}

public sealed class AssessLossQueryValidator : AbstractValidator<AssessLossQuery>
{
    public AssessLossQueryValidator()
    {
        RuleFor(x => x.ActualAcPowerKw).GreaterThanOrEqualTo(0.0);
        RuleFor(x => x.Weather).NotNull().SetValidator(new WeatherFeaturesValidator());
        RuleFor(x => x.Algorithm).MustBeKnownAlgorithm();
    }
}

public sealed class GetForecastQueryValidator : AbstractValidator<GetForecastQuery>
{
    public GetForecastQueryValidator()
    {
        RuleFor(x => x.Latitude).InclusiveBetween(-90.0, 90.0);
        RuleFor(x => x.Longitude).InclusiveBetween(-180.0, 180.0);
        RuleFor(x => x.Days).InclusiveBetween(1, 7);
        RuleFor(x => x.InverterCount).InclusiveBetween(1, 500);
        RuleFor(x => x.Algorithm).MustBeKnownAlgorithm();
    }
}

public sealed class UpdateProfileValidator : AbstractValidator<UpdateProfileCommand>
{
    public UpdateProfileValidator()
    {
        RuleFor(x => x.DisplayName)
            .MaximumLength(120)
            .When(x => !string.IsNullOrWhiteSpace(x.DisplayName));
        RuleFor(x => x.Email)
            .EmailAddress()
            .When(x => !string.IsNullOrWhiteSpace(x.Email));
        RuleFor(x => x.Timezone)
            .MaximumLength(80)
            .When(x => !string.IsNullOrWhiteSpace(x.Timezone));
        RuleFor(x => x.Locale)
            .MaximumLength(20)
            .When(x => !string.IsNullOrWhiteSpace(x.Locale));
    }
}

public sealed class SetWorkspaceModelValidator : AbstractValidator<SetWorkspaceModelCommand>
{
    public SetWorkspaceModelValidator()
    {
        RuleFor(x => x.ModelId)
            .NotEmpty()
            .WithMessage("modelId is required.");
    }
}
