using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Auth;

namespace SolarX.Api.Controllers;

[Route("api/v2/auth")]
public sealed class AuthController(RegisterHandler registerHandler) : ApiControllerBase
{
    [HttpPost("register")]
    [ProducesResponseType(typeof(AuthUserResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Register(
        [FromBody] RegisterRequest request,
        CancellationToken cancellationToken)
    {
        var command = new RegisterCommand(request.Email, request.Password, request.DisplayName);

        if (await ValidateAsync(command, cancellationToken) is { } invalid)
        {
            return invalid;
        }

        var result = await registerHandler.HandleAsync(command, cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return StatusCode(StatusCodes.Status201Created, result.Value.ToResponse());
    }
}
