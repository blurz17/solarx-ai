using SolarX.Application.Abstractions;
using SolarX.Application.Audits;
using SolarX.Application.Common;
using SolarX.Application.Workspaces;
using SolarX.Domain.Audit;
using SolarX.Domain.Readings;

namespace SolarX.Application.Datasets;

/// <summary>
/// Query for the fleet audit of an uploaded dataset's persisted readings.
/// Reuses <see cref="FleetAuditRunner"/>, the same path dataset processing uses.
/// </summary>
public sealed record GetDatasetAuditQuery(
    Guid UserId,
    Guid DatasetId,
    string? Algorithm,
    string? PlantId);

/// <summary>
/// Handler for <see cref="GetDatasetAuditQuery"/>. Verifies workspace membership
/// and that the dataset has been processed before returning its audit.
/// </summary>
public sealed class GetDatasetAuditHandler(
    IDatasetRepository datasets,
    WorkspaceHandler workspaceHandler,
    IReadingRepository readings,
    IPlantRepository plants,
    FleetAuditRunner auditRunner)
{
    public async Task<Result<FleetAudit>> HandleAsync(
        GetDatasetAuditQuery query,
        CancellationToken cancellationToken = default)
    {
        var dataset = await datasets.FindByIdAsync(query.DatasetId, cancellationToken);
        if (dataset is null)
        {
            return Result<FleetAudit>.Fail(Error.NotFound("Dataset not found."));
        }

        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(query.UserId, cancellationToken);
        if (workspaceId is null || workspaceId != dataset.WorkspaceId)
        {
            return Result<FleetAudit>.Fail(Error.NotFound("Dataset not found."));
        }

        if (!string.Equals(dataset.Status, "processed", StringComparison.OrdinalIgnoreCase))
        {
            return Result<FleetAudit>.Fail(
                new Error("dataset_not_processed", "Dataset must be processed before its audit can be retrieved."));
        }

        var datasetReadings = await readings.FindByDatasetAsync(query.DatasetId, cancellationToken);
        var workspacePlants = await plants.FindByWorkspaceAsync(workspaceId.Value, cancellationToken);
        var plantById = workspacePlants.ToDictionary(p => p.Id, p => p.Name);

        var auditReadings = datasetReadings
            .Select(r => new AuditReading(
                r.Timestamp.DateTime,
                plantById.TryGetValue(r.PlantId, out var plantName) ? plantName : r.PlantId.ToString(),
                r.SourceKey,
                r.AcPowerKw,
                r.Irradiation,
                r.AmbientTemperature,
                r.ModuleTemperature,
                r.RelativeHumidity,
                r.CloudCover,
                r.WindSpeed))
            .ToList();

        return await auditRunner.RunAsync(auditReadings, query.Algorithm, query.PlantId, cancellationToken);
    }
}
