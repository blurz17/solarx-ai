using SolarX.Application.Common;
using SolarX.Application.Predictions;
using SolarX.Domain.Loss;
using SolarX.Domain.Prediction;
using SolarX.Domain.Weather;

namespace SolarX.Application.Loss;

public sealed record AssessLossQuery(
    double ActualAcPowerKw,
    WeatherFeatures Weather,
    string? Algorithm);

public sealed record LossResult(Algorithm Algorithm, LossAssessment Assessment);

public sealed class AssessLossHandler(PredictPowerHandler predictPowerHandler)
{
    public async Task<Result<LossResult>> HandleAsync(
        AssessLossQuery query,
        CancellationToken cancellationToken = default)
    {
        var prediction = await predictPowerHandler.HandleAsync(
            new PredictPowerQuery(query.Weather, query.Algorithm, 1),
            cancellationToken);

        if (!prediction.IsSuccess)
        {
            return Result<LossResult>.Fail(prediction.Error!);
        }

        var result = prediction.Value;
        var assessment = LossPolicy.Assess(
            query.ActualAcPowerKw,
            result.PerInverterKw,
            query.Weather.Irradiation,
            result.Derived.TempDiff);

        return Result<LossResult>.Ok(new LossResult(result.Algorithm, assessment));
    }
}
