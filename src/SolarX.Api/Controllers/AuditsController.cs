using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Audits;

namespace SolarX.Api.Controllers;

[Route("api/v2/audits")]
public sealed class AuditsController(
    DemoAuditHandler demoAuditHandler,
    CsvAuditHandler csvAuditHandler) : ApiControllerBase
{
    private const long MaxCsvBytes = 10 * 1024 * 1024;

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

    [HttpPost]
    [RequestSizeLimit(MaxCsvBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxCsvBytes)]
    [ProducesResponseType(typeof(AuditResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Upload(
        [FromForm] string? algorithm,
        [FromForm] IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            ModelState.AddModelError("file", "A non-empty CSV file is required.");
            return ValidationProblem(ModelState);
        }

        if (file.Length > MaxCsvBytes)
        {
            ModelState.AddModelError("file", "The CSV file must be 10 MB or smaller.");
            return ValidationProblem(ModelState);
        }

        if (!string.Equals(Path.GetExtension(file.FileName), ".csv", StringComparison.OrdinalIgnoreCase))
        {
            ModelState.AddModelError("file", "Only .csv files are supported.");
            return ValidationProblem(ModelState);
        }

        await using var stream = file.OpenReadStream();
        var result = await csvAuditHandler.HandleAsync(
            new CsvAuditCommand(stream, algorithm),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Value.ToResponse())
            : FromError(result.Error!);
    }
}
