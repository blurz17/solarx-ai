using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Api.Middleware;
using SolarX.Application.Auth;
using SolarX.Application.Common;

namespace SolarX.Api.Controllers;

[Route("api/v2/auth")]
public sealed class AuthController(
    RegisterHandler registerHandler,
    LoginHandler loginHandler,
    RefreshSessionHandler refreshSessionHandler,
    LogoutHandler logoutHandler,
    GetCurrentUserHandler getCurrentUserHandler,
    ResetPasswordHandler resetPasswordHandler,
    ChangePasswordHandler changePasswordHandler) : ApiControllerBase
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

    [HttpPost("login")]
    [RateLimit("login")]
    [ProducesResponseType(typeof(AuthSessionResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var command = new LoginCommand(
            request.Email,
            request.Password,
            request.RememberMe,
            Request.Headers.UserAgent.ToString(),
            HttpContext.Connection.RemoteIpAddress?.ToString());

        if (await ValidateAsync(command, cancellationToken) is { } invalid)
        {
            return invalid;
        }

        var result = await loginHandler.HandleAsync(command, cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return Ok(result.Value.ToResponse());
    }

    [HttpPost("refresh")]
    [ProducesResponseType(typeof(AuthSessionResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Refresh(
        [FromBody] RefreshRequest request,
        CancellationToken cancellationToken)
    {
        var command = new RefreshSessionCommand(request.RefreshToken);

        if (await ValidateAsync(command, cancellationToken) is { } invalid)
        {
            return invalid;
        }

        var result = await refreshSessionHandler.HandleAsync(command, cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return Ok(result.Value.ToResponse());
    }

    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(
        [FromBody] LogoutRequest? request,
        [FromQuery] bool all,
        CancellationToken cancellationToken)
    {
        await logoutHandler.HandleAsync(
            new LogoutCommand(request?.RefreshToken, all),
            cancellationToken);

        return NoContent();
    }

    // SECURITY-DEBT(D9): password reset has no proof of ownership — by explicit
    // product decision anyone who knows an email can set a new password. Revisit
    // before real users; see docs/02-phase-1-identity.md.
    [HttpPost("reset-password")]
    [RateLimit("reset")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordRequest request,
        CancellationToken cancellationToken)
    {
        var command = new ResetPasswordCommand(request.Email, request.NewPassword, request.ConfirmPassword);

        if (await ValidateAsync(command, cancellationToken) is { } invalid)
        {
            return invalid;
        }

        var result = await resetPasswordHandler.HandleAsync(command, cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return NoContent();
    }

    [Authorize]
    [HttpPost("change-password")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangePasswordRequest? request,
        CancellationToken cancellationToken)
    {
        // Empty body is a no-op: leave the current password unchanged.
        if (request is null ||
            (string.IsNullOrWhiteSpace(request.CurrentPassword) &&
             string.IsNullOrWhiteSpace(request.NewPassword) &&
             string.IsNullOrWhiteSpace(request.ConfirmPassword)))
        {
            return NoContent();
        }

        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var command = new ChangePasswordCommand(
            userId,
            request.CurrentPassword,
            request.NewPassword,
            request.ConfirmPassword);

        if (await ValidateAsync(command, cancellationToken) is { } invalid)
        {
            return invalid;
        }

        var result = await changePasswordHandler.HandleAsync(command, cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType(typeof(AuthUserResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Me(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var result = await getCurrentUserHandler.HandleAsync(userId, cancellationToken);
        if (!result.IsSuccess)
        {
            return FromError(result.Error!);
        }

        return Ok(result.Value.ToResponse());
    }
}
