using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Audits;

namespace SolarX.Api.Controllers;

[Route("api/v2/audits")]
public sealed class AuditsController(
    DemoAuditHandler demoAuditHandler) : ApiControllerBase
{
    [HttpGet("demo")]
    [ProducesResponseType(typeof(AuditResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDemo(
        [FromQuery] string? algorithm,
        [FromQuery] string? plantId,
        CancellationToken cancellationToken)
    {
        var result = await demoAuditHandler.HandleAsync(
            new DemoAuditQuery(algorithm, plantId),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Value.ToResponse())
            : FromError(result.Error!);
    }
}
