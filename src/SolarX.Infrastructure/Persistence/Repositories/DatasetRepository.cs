using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Datasets;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class DatasetRepository(SolarXDbContext dbContext) : IDatasetRepository
{
    public Task<Dataset?> FindByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default) =>
        dbContext.Datasets.SingleOrDefaultAsync(dataset => dataset.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Dataset>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default) =>
        await dbContext.Datasets
            .Where(dataset => dataset.WorkspaceId == workspaceId && dataset.DeletedAt == null)
            .OrderByDescending(dataset => dataset.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task<(IReadOnlyList<Dataset> Items, int TotalCount)> FindByWorkspacePagedAsync(
        Guid workspaceId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Datasets
            .Where(dataset => dataset.WorkspaceId == workspaceId && dataset.DeletedAt == null)
            .OrderByDescending(dataset => dataset.CreatedAt);

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<IReadOnlyList<Dataset>> FindByStatusAsync(
        IReadOnlyList<string> statuses,
        CancellationToken cancellationToken = default) =>
        await dbContext.Datasets
            .Where(dataset => statuses.Contains(dataset.Status) && dataset.DeletedAt == null)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<DatasetCheck>> FindChecksByDatasetAsync(
        Guid datasetId,
        CancellationToken cancellationToken = default) =>
        await dbContext.DatasetChecks
            .Where(check => check.DatasetId == datasetId)
            .OrderBy(check => check.CreatedAt)
            .ToListAsync(cancellationToken);

    public Task AddAsync(Dataset dataset, CancellationToken cancellationToken = default) =>
        dbContext.Datasets.AddAsync(dataset, cancellationToken).AsTask();
}
