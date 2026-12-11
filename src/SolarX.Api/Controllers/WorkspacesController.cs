using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Common;
using SolarX.Application.Models;
using SolarX.Application.Workspaces;

namespace SolarX.Api.Controllers;

[Authorize]
[Route("api/v2/workspaces")]
public sealed class WorkspacesController(
    WorkspaceHandler handler,
    GetWorkspaceModelHandler getWorkspaceModelHandler,
    SetWorkspaceModelHandler setWorkspaceModelHandler,
    GetWorkspaceEvaluationHandler getWorkspaceEvaluationHandler) : ApiControllerBase
{
    private const int MaxRangeDays = 366;

    [HttpGet("current")]
    [ProducesResponseType(typeof(WorkspaceSummaryResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetCurrent(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var workspace = await handler.GetCurrentWorkspaceAsync(userId, cancellationToken);
        if (workspace is null)
        {
            return FromError(new Error("not_found", "Workspace not found."));
        }

        return Ok(new WorkspaceSummaryResponse(
            workspace.Id.ToString(),
            workspace.Name,
            workspace.IsDemo,
            workspace.Plan,
            workspace.PanelCount,
            workspace.PlantCount,
            workspace.CreatedAt.ToString("o")));
    }

    [HttpGet("current/model")]
    [ProducesResponseType(typeof(WorkspaceModelResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetWorkspaceModel(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var result = await getWorkspaceModelHandler.HandleAsync(new GetWorkspaceModelQuery(userId), cancellationToken);
        return result.IsSuccess
            ? Ok(new WorkspaceModelResponse(result.Value.ActiveModelId, result.Value.Configured, result.Value.UpdatedAt))
            : FromError(result.Error!);
    }

    [HttpPut("current/model")]
    [ProducesResponseType(typeof(WorkspaceModelResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetWorkspaceModel(
        [FromBody] SetWorkspaceModelRequest request,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (await ValidateAsync(new SetWorkspaceModelCommand(userId, request.ModelId), cancellationToken) is { } invalid)
        {
            return invalid;
        }

        var result = await setWorkspaceModelHandler.HandleAsync(
            new SetWorkspaceModelCommand(userId, request.ModelId), cancellationToken);
        return result.IsSuccess
            ? Ok(new WorkspaceModelResponse(result.Value.ActiveModelId, result.Value.Configured, result.Value.UpdatedAt))
            : FromError(result.Error!);
    }

    [HttpGet("current/evaluation")]
    [ProducesResponseType(typeof(WorkspaceEvaluationResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetWorkspaceEvaluation(
        string? from,
        string? to,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        DateOnly fromDate;
        DateOnly toDate;
        try
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            fromDate = string.IsNullOrWhiteSpace(from) ? today.AddDays(-29) : DateOnly.Parse(from);
            toDate = string.IsNullOrWhiteSpace(to) ? today : DateOnly.Parse(to);
        }
        catch
        {
            return FromError(Error.BadRequest("from and to must be valid dates (yyyy-MM-dd)."));
        }

        if (fromDate > toDate)
        {
            return FromError(Error.BadRequest("from must not be after to."));
        }

        if ((toDate.DayNumber - fromDate.DayNumber) > MaxRangeDays)
        {
            return FromError(Error.BadRequest("The date range must not exceed 366 days."));
        }

        var result = await getWorkspaceEvaluationHandler.HandleAsync(
            new GetWorkspaceEvaluationQuery(userId, fromDate, toDate), cancellationToken);
        return result.IsSuccess
            ? Ok(new WorkspaceEvaluationResponse(
                result.Value.ActiveModelId,
                result.Value.Dataset is { } d
                    ? new WorkspaceEvaluationDatasetResponse(d.DatasetId, d.Rows, d.From, d.To)
                    : null,
                result.Value.Metrics is { } m
                    ? new WorkspaceEvaluationMetricsResponse(m.Mae, m.Rmse, m.R2, m.Mape, m.Samples)
                    : null,
                result.Value.Benchmarks.Select(b => new EvaluationBenchmarkResponse(
                    b.Algorithm, b.Name, b.IsWinner, b.IsActive, b.TestMae, b.TestR2)).ToList(),
                result.Value.FeatureImportances.Select(f => new FeatureImportanceResponse(f.Feature, f.Label, f.Importance)).ToList()))
            : FromError(result.Error!);
    }
}

[Authorize]
[Route("api/v2/plants")]
public sealed class PlantsController(WorkspaceHandler handler) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PlantSummaryResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetPlants(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        var plants = await handler.GetPlantsAsync(userId, cancellationToken);
        return Ok(plants.Select(p => new PlantSummaryResponse(
            p.Id.ToString(),
            p.Name,
            p.ExternalPlantId,
            p.CapacityKwp,
            p.InverterCount)).ToList());
    }

    [HttpGet("{plantId}/inverters")]
    [ProducesResponseType(typeof(IReadOnlyList<InverterSummaryResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetPlantInverters(
        string plantId,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var _))
        {
            return FromError(new Error("unauthorized", "A valid access token is required."));
        }

        if (!Guid.TryParse(plantId, out var plantGuid))
        {
            return FromError(new Error("validation_failed", "Invalid plant id."));
        }

        var inverters = await handler.GetPlantInvertersAsync(plantGuid, cancellationToken);
        if (inverters is null)
        {
            return FromError(new Error("not_found", "Plant not found."));
        }

        return Ok(inverters.Select(i => new InverterSummaryResponse(
            i.Id.ToString(),
            i.SourceKey,
            i.Name,
            i.CapacityKw,
            i.PanelCount)).ToList());
    }
}
