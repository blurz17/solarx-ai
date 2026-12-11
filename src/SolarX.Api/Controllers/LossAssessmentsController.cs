using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Loss;

namespace SolarX.Api.Controllers;

[Route("api/v2/loss-assessments")]
public sealed class LossAssessmentsController(AssessLossHandler handler) : ApiControllerBase
{
    [HttpPost]
    [ProducesResponseType(typeof(LossAssessmentResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Create(
        [FromBody] LossAssessmentRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Weather is null)
        {
            ModelState.AddModelError("weather", "Weather is required.");
            return ValidationProblem(ModelState);
        }

        var query = new AssessLossQuery(
            request.ActualAcPowerKw,
            request.Weather.ToDomain(),
            request.Algorithm);

        if (await ValidateAsync(query, cancellationToken) is { } invalid)
        {
            return invalid;
        }

        var result = await handler.HandleAsync(query, cancellationToken);
        return result.IsSuccess
            ? Ok(result.Value.ToResponse())
            : FromError(result.Error!);
    }
}
