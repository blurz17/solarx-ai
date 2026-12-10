using System.Text.Json;
using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Application.Predictions;
using SolarX.Domain.Loss;
using SolarX.Domain.Prediction;
using SolarX.Domain.Weather;

namespace SolarX.Application.Loss;

public sealed record AssessLossQuery(
    double ActualAcPowerKw,
    WeatherFeatures Weather,
    string? Algorithm,
    Guid? UserId = null,
    Guid? WorkspaceId = null);

public sealed record LossResult(Algorithm Algorithm, LossAssessment Assessment);

public sealed class AssessLossHandler(
    PredictPowerHandler predictPowerHandler,
    ILossAssessmentRepository lossAssessmentRepository,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<LossResult>> HandleAsync(
        AssessLossQuery query,
        CancellationToken cancellationToken = default)
    {
        var prediction = await predictPowerHandler.HandleAsync(
            new PredictPowerQuery(query.Weather, query.Algorithm, 1, query.UserId, query.WorkspaceId),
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

        var lossResult = new LossResult(result.Algorithm, assessment);

        await PersistAsync(query, lossResult, cancellationToken);
        return Result<LossResult>.Ok(lossResult);
    }

    private async Task PersistAsync(
        AssessLossQuery query,
        LossResult result,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;

        var entity = new Domain.Loss.StoredLossAssessment
        {
            Id = Guid.NewGuid(),
            UserId = query.UserId,
            WorkspaceId = query.WorkspaceId,
            Algorithm = result.Algorithm.Id,
            ActualKw = query.ActualAcPowerKw,
            ExpectedKw = result.Assessment.ExpectedKw,
            RequestPayload = JsonSerializer.Serialize(
                new { query.ActualAcPowerKw, query.Weather, query.Algorithm }),
            ResponsePayload = JsonSerializer.Serialize(result),
            CreatedAt = now,
        };

        await lossAssessmentRepository.AddAsync(entity, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
