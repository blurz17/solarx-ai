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
            ModelState.AddModelError(failure.PropertyName, failure.ErrorMessage);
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
            "upstream_unavailable" => StatusCodes.Status503ServiceUnavailable,
            _ => StatusCodes.Status500InternalServerError,
        };

        return Problem(statusCode: statusCode, title: error.Code, detail: error.Message);
    }
}
