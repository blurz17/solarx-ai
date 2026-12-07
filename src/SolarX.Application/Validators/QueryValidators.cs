using FluentValidation;
using SolarX.Application.Forecasting;
using SolarX.Application.Loss;
using SolarX.Application.Predictions;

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
