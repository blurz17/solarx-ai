using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using SolarX.Application.Common;

namespace SolarX.Api.Controllers;

[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    protected async Task<IActionResult?> ValidateAsync<T>(T request, CancellationToken cancellationToken = default)
    {
        var validator = HttpContext.RequestServices.GetService<IValidator<T>>();
        if (validator is null)
        {
            return null;
        }

        var result = await validator.ValidateAsync(request, cancellationToken);
        if (result.IsValid)
        {
            return null;
        }

        foreach (var failure in result.Errors)
        {
            ModelState.AddModelError(ToCamelCasePath(failure.PropertyName), failure.ErrorMessage);
        }

        return ValidationProblem(ModelState);
    }

    protected IActionResult FromError(Error error)
    {
        if (error.ValidationErrors is { Count: > 0 } validationErrors)
        {
            foreach (var (field, messages) in validationErrors)
            {
                foreach (var message in messages)
                {
                    ModelState.AddModelError(field, message);
                }
            }

            return ValidationProblem(ModelState);
        }

        var statusCode = error.Code switch
        {
            "not_found" => StatusCodes.Status404NotFound,
            "bad_request" => StatusCodes.Status400BadRequest,
            "validation_failed" => StatusCodes.Status400BadRequest,
            "email_taken" => StatusCodes.Status409Conflict,
            "invalid_credentials" => StatusCodes.Status401Unauthorized,
            "token_expired" => StatusCodes.Status401Unauthorized,
            "unauthorized" => StatusCodes.Status401Unauthorized,
            "invalid_current_password" => StatusCodes.Status400BadRequest,
            "unknown_model" => StatusCodes.Status400BadRequest,
            "upstream_unavailable" => StatusCodes.Status503ServiceUnavailable,
            "unsupported_media_type" => StatusCodes.Status415UnsupportedMediaType,
            "payload_too_large" => StatusCodes.Status413RequestEntityTooLarge,
            "not_validated" => StatusCodes.Status409Conflict,
            "dataset_not_processed" => StatusCodes.Status409Conflict,
            _ => StatusCodes.Status500InternalServerError,
        };

        return Problem(statusCode: statusCode, title: error.Code, detail: error.Message);
    }

    /// <summary>
    /// Field errors travel camelCase ("password", "weather.irradiation"), matching
    /// the JSON contract, even though the Application query/command properties are
    /// PascalCase.
    /// </summary>
    private static string ToCamelCasePath(string path) =>
        string.Join(
            '.',
            path.Split('.').Select(segment =>
                string.IsNullOrEmpty(segment)
                    ? segment
                    : char.ToLowerInvariant(segment[0]) + segment[1..]));
}
