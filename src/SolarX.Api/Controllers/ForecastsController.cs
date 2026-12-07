using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Forecasting;

namespace SolarX.Api.Controllers;

[Route("api/v2/forecasts")]
public sealed class ForecastsController(GetForecastHandler handler) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(ForecastResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(
        [FromQuery] double latitude = 12.97,
        [FromQuery] double longitude = 77.59,
        [FromQuery] int days = 3,
        [FromQuery] int inverterCount = 1,
        [FromQuery] string? algorithm = null,
        CancellationToken cancellationToken = default)
    {
        var query = new GetForecastQuery(latitude, longitude, days, inverterCount, algorithm);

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
