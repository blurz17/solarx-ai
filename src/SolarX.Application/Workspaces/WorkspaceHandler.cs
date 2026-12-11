using SolarX.Application.Abstractions;
using SolarX.Domain.Identity;
using SolarX.Domain.Plants;

namespace SolarX.Application.Workspaces;

public sealed record WorkspaceSummary(
    Guid Id,
    string Name,
    bool IsDemo,
    string Plan,
    int PanelCount,
    int PlantCount,
    DateTimeOffset CreatedAt);

public sealed record PlantSummary(
    Guid Id,
    string Name,
    string ExternalPlantId,
    double CapacityKwp,
    int InverterCount);

public sealed record InverterSummary(
    Guid Id,
    string SourceKey,
    string Name,
    double CapacityKw,
    int PanelCount);

public sealed class WorkspaceHandler(
    IWorkspaceRepository workspaces,
    IPlantRepository plants,
    IInverterRepository inverters)
{
    public async Task<WorkspaceSummary?> GetCurrentWorkspaceAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(userId, cancellationToken);
        if (membership is null)
        {
            return null;
        }

        var workspace = membership.Workspace;
        if (workspace is null)
        {
            return null;
        }

        var workspacePlants = await plants.FindByWorkspaceAsync(workspace.Id, cancellationToken);
        var plantCount = workspacePlants.Count;

        var panelCount = 0;
        foreach (var plant in workspacePlants)
        {
            var plantInverters = await inverters.FindByPlantAsync(plant.Id, cancellationToken);
            foreach (var inverter in plantInverters)
            {
                panelCount += await inverters.GetPanelCountAsync(inverter.Id, cancellationToken);
            }
        }

        return new WorkspaceSummary(
            workspace.Id,
            workspace.Name,
            workspace.IsDemo,
            workspace.Plan,
            panelCount,
            plantCount,
            workspace.CreatedAt);
    }

    public async Task<Guid?> GetWorkspaceIdForUserAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(userId, cancellationToken);
        return membership?.WorkspaceId;
    }

    public async Task<IReadOnlyList<PlantSummary>> GetPlantsAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var workspaceId = await GetWorkspaceIdForUserAsync(userId, cancellationToken);
        if (workspaceId is null)
        {
            return [];
        }

        var workspacePlants = await plants.FindByWorkspaceAsync(workspaceId.Value, cancellationToken);
        var summaries = new List<PlantSummary>(workspacePlants.Count);

        foreach (var plant in workspacePlants)
        {
            var plantInverters = await inverters.FindByPlantAsync(plant.Id, cancellationToken);
            summaries.Add(new PlantSummary(
                plant.Id,
                plant.Name,
                plant.Slug,
                0.0,
                plantInverters.Count));
        }

        return summaries;
    }

    public async Task<IReadOnlyList<InverterSummary>?> GetPlantInvertersAsync(
        Guid plantId,
        CancellationToken cancellationToken = default)
    {
        var plant = await plants.FindByIdAsync(plantId, cancellationToken);
        if (plant is null)
        {
            return null;
        }

        var plantInverters = await inverters.FindByPlantAsync(plantId, cancellationToken);
        var summaries = new List<InverterSummary>(plantInverters.Count);

        foreach (var inverter in plantInverters)
        {
            var panelCount = await inverters.GetPanelCountAsync(inverter.Id, cancellationToken);
            summaries.Add(new InverterSummary(
                inverter.Id,
                inverter.SourceKey,
                inverter.Name,
                0.0,
                panelCount));
        }

        return summaries;
    }
}
