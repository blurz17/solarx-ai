using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Predictions;

namespace SolarX.Api.Controllers;

[Route("api/v2/predictions")]
public sealed class PredictionsController(PredictPowerHandler handler) : ApiControllerBase
{
    [HttpPost]
    [ProducesResponseType(typeof(PredictionResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Create(
        [FromBody] PredictionRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Weather is null)
        {
            ModelState.AddModelError("weather", "Weather is required.");
            return ValidationProblem(ModelState);
        }

        var query = new PredictPowerQuery(
            request.Weather.ToDomain(),
            request.Algorithm,
            request.InverterCount);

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
