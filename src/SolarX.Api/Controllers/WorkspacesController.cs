using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SolarX.Api.Contracts;
using SolarX.Application.Common;
using SolarX.Application.Workspaces;

namespace SolarX.Api.Controllers;

[Authorize]
[Route("api/v2/workspaces")]
public sealed class WorkspacesController(WorkspaceHandler handler) : ApiControllerBase
{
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
