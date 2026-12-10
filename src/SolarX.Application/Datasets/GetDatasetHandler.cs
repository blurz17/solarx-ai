using System.Text.Json;
using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Application.Workspaces;

namespace SolarX.Application.Datasets;

/// <summary>
/// Query to fetch a dataset's status, progress, checks and counts.
/// </summary>
public sealed record GetDatasetQuery(
    Guid DatasetId,
    Guid UserId);

/// <summary>
/// Application-level dataset detail, mapped to the API contract by the controller.
/// </summary>
public sealed record DatasetDetail(
    Guid Id,
    string Status,
    double Progress,
    string Name,
    long ByteSize,
    DateTimeOffset CreatedAt,
    int RowCount,
    int RowsAccepted,
    int RowsRejected,
    IReadOnlyList<DatasetCheckResult> Checks,
    string? ErrorMessage);

/// <summary>
/// Handler for <see cref="GetDatasetQuery"/>. Verifies workspace membership
/// before returning dataset details.
/// </summary>
public sealed class GetDatasetHandler(
    IDatasetRepository datasetRepository,
    WorkspaceHandler workspaceHandler)
{
    public async Task<Result<DatasetDetail>> HandleAsync(
        GetDatasetQuery query,
        CancellationToken cancellationToken = default)
    {
        var dataset = await datasetRepository.FindByIdAsync(query.DatasetId, cancellationToken);
        if (dataset is null)
        {
            return Result<DatasetDetail>.Fail(Error.NotFound("Dataset not found."));
        }

        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(query.UserId, cancellationToken);
        if (workspaceId is null || workspaceId != dataset.WorkspaceId)
        {
            return Result<DatasetDetail>.Fail(Error.NotFound("Dataset not found."));
        }

        var checks = await datasetRepository.FindChecksByDatasetAsync(query.DatasetId, cancellationToken);

        var checkResults = checks.Select(c => new DatasetCheckResult(
            c.Code,
            c.Severity,
            c.Message,
            c.FixHint,
            c.AffectedRows,
            string.IsNullOrWhiteSpace(c.SampleRows) ? null : JsonSerializer.Deserialize<IReadOnlyList<object?>>(c.SampleRows) ?? []))
            .ToList();

        var detail = new DatasetDetail(
            dataset.Id,
            dataset.Status,
            dataset.Progress,
            dataset.Name,
            dataset.ByteSize,
            dataset.CreatedAt,
            dataset.RowCount,
            dataset.RowsAccepted,
            dataset.RowsRejected,
            checkResults,
            dataset.ErrorMessage);

        return Result<DatasetDetail>.Ok(detail);
    }
}
