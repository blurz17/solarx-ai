using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Abstractions;
using SolarX.Domain.Prediction;

namespace SolarX.Api.Controllers;

[ApiController]
[Route("health")]
[Route("api/v2/health")]
public sealed class HealthController(IAiInferenceClient inferenceClient) : ControllerBase
{
    private const string Version = "2.0.0";

    [HttpGet]
    [ProducesResponseType(typeof(HealthResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        try
        {
            var loaded = await inferenceClient.GetLoadedAlgorithmsAsync(cancellationToken);
            return Ok(new HealthResponse(
                "ok",
                Version,
                loaded.Count > 0,
                ModelCatalog.DefaultAlgorithmId,
                loaded));
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return Problem(
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "AI service unavailable",
                detail: "The Python inference service is not reachable.");
        }
    }

    [HttpGet("live")]
    public IActionResult Live() => Ok(new { status = "ok", version = Version });

    [HttpGet("ready")]
    public Task<IActionResult> Ready(CancellationToken cancellationToken) => Get(cancellationToken);
}
