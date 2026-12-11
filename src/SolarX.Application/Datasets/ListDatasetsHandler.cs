using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Application.Workspaces;

namespace SolarX.Application.Datasets;

/// <summary>
/// Query to list datasets for a workspace, paged.
/// </summary>
public sealed record ListDatasetsQuery(
    Guid UserId,
    int Page,
    int PageSize);

/// <summary>
/// Paged dataset summary.
/// </summary>
public sealed record DatasetPagedResult(
    IReadOnlyList<DatasetSummary> Items,
    int TotalCount);

/// <summary>
/// Summary of a dataset for list views.
/// </summary>
public sealed record DatasetSummary(
    Guid Id,
    string OriginalFilename,
    string Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ProcessedAt);

/// <summary>
/// Handler for <see cref="ListDatasetsQuery"/>.
/// </summary>
public sealed class ListDatasetsHandler(
    IDatasetRepository datasetRepository,
    WorkspaceHandler workspaceHandler)
{
    public async Task<Result<DatasetPagedResult>> HandleAsync(
        ListDatasetsQuery query,
        CancellationToken cancellationToken = default)
    {
        var workspaceId = await workspaceHandler.GetWorkspaceIdForUserAsync(query.UserId, cancellationToken);
        if (workspaceId is null)
        {
            return Result<DatasetPagedResult>.Fail(Error.NotFound("Workspace not found for the current user."));
        }

        var (items, totalCount) = await datasetRepository.FindByWorkspacePagedAsync(
            workspaceId.Value, query.Page, query.PageSize, cancellationToken);

        var result = new DatasetPagedResult(
            items.Select(d => new DatasetSummary(
                d.Id,
                d.Name,
                d.Status,
                d.CreatedAt,
                d.ProcessedAt)).ToList(),
            totalCount);

        return Result<DatasetPagedResult>.Ok(result);
    }
}
