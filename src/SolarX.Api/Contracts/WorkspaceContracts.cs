namespace SolarX.Api.Contracts;

public sealed record WorkspaceSummaryResponse(
    string Id,
    string Name,
    bool IsDemo,
    string Plan,
    int PanelCount,
    int PlantCount,
    string CreatedAt);

public sealed record PlantSummaryResponse(
    string Id,
    string Name,
    string ExternalPlantId,
    double CapacityKwp,
    int InverterCount);

public sealed record InverterSummaryResponse(
    string Id,
    string SourceKey,
    string Name,
    double CapacityKw,
    int PanelCount);
