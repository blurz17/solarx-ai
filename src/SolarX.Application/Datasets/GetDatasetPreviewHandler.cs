using System.Text.Json;
using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Application.Workspaces;

namespace SolarX.Application.Datasets;

/// <summary>
/// Query to fetch a parsed preview of a dataset CSV.
/// </summary>
public sealed record GetDatasetPreviewQuery(
    Guid DatasetId,
    Guid UserId,
    int Rows);

/// <summary>
/// Handler for <see cref="GetDatasetPreviewQuery"/>. Verifies workspace membership
/// before returning the preview.
/// </summary>
public sealed class GetDatasetPreviewHandler(
    IDatasetRepository datasetRepository,
    IFileStore fileStore,
    IDatasetValidationService validationService,
    WorkspaceHandler workspaceHandler)
{
    public async Task<Result<DatasetPreview>> HandleAsync(
        GetDatasetPreviewQuery query,
        CancellationToken cancellationToken = default)
    {
        var dataset = await datasetRepository.FindByIdAsync(query.DatasetId, cancellationToken);
        if (dataset is null)
        {
            return Result<DatasetPreview>.Fail(Error.NotFound("Dataset not found."));
        }

        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(query.UserId, cancellationToken);
        if (workspaceId is null || workspaceId != dataset.WorkspaceId)
        {
            return Result<DatasetPreview>.Fail(Error.NotFound("Dataset not found."));
        }

        await using var stream = await fileStore.OpenReadAsync(
            dataset.WorkspaceId, dataset.Id, cancellationToken);
        if (stream is null)
        {
            return Result<DatasetPreview>.Fail(Error.NotFound("Dataset blob could not be read from storage."));
        }

        var preview = await validationService.PreviewAsync(stream, query.Rows, cancellationToken);
        return Result<DatasetPreview>.Ok(preview);
    }
}
