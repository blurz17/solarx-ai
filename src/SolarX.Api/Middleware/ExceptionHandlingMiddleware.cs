using Microsoft.AspNetCore.Mvc;
using Polly.Timeout;

namespace SolarX.Api.Middleware;

/// <summary>
/// Maps unexpected exceptions to RFC 7807 ProblemDetails responses.
/// Expected failures are returned as Results by the application handlers.
/// </summary>
public sealed class ExceptionHandlingMiddleware(
    RequestDelegate next,
    ILogger<ExceptionHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // Client disconnected.
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Unhandled exception for {Method} {Path}",
                context.Request.Method, context.Request.Path);

            if (context.Response.HasStarted)
            {
                throw;
            }

            var isUpstream = exception is HttpRequestException
                or TaskCanceledException
                or TimeoutRejectedException;
            var statusCode = isUpstream
                ? StatusCodes.Status503ServiceUnavailable
                : StatusCodes.Status500InternalServerError;

            context.Response.Clear();
            context.Response.StatusCode = statusCode;
            context.Response.ContentType = "application/problem+json";

            var problem = new ProblemDetails
            {
                Status = statusCode,
                Title = isUpstream ? "Upstream service unavailable" : "An unexpected error occurred",
                Detail = isUpstream
                    ? "The Python inference service could not be reached or timed out."
                    : "The server could not complete the request.",
                Instance = context.Request.Path,
            };

            await context.Response.WriteAsJsonAsync(
                problem,
                options: (System.Text.Json.JsonSerializerOptions?)null,
                contentType: "application/problem+json");
        }
    }
}
