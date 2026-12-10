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
            .Where(dataset => dataset.WorkspaceId == workspaceId)
            .OrderByDescending(dataset => dataset.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Dataset>> FindByStatusAsync(
        IReadOnlyList<string> statuses,
        CancellationToken cancellationToken = default) =>
        await dbContext.Datasets
            .Where(dataset => statuses.Contains(dataset.Status))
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
