using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Models;

namespace SolarX.Api.Controllers;

[Route("api/v2/models")]
public sealed class ModelsController(GetModelsHandler handler) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(ModelsResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(cancellationToken);
        return result.IsSuccess
            ? Ok(result.Value.ToResponse())
            : FromError(result.Error!);
    }
}
