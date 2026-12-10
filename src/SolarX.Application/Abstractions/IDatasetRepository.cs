using SolarX.Domain.Datasets;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Dataset aggregate root repository. Manages datasets and their validation
/// checks through navigation, not through separate repository calls.
/// </summary>
public interface IDatasetRepository
{
    Task<Dataset?> FindByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Dataset>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<Dataset> Items, int TotalCount)> FindByWorkspacePagedAsync(
        Guid workspaceId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Dataset>> FindByStatusAsync(
        IReadOnlyList<string> statuses,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<DatasetCheck>> FindChecksByDatasetAsync(
        Guid datasetId,
        CancellationToken cancellationToken = default);

    Task AddAsync(Dataset dataset, CancellationToken cancellationToken = default);
}
