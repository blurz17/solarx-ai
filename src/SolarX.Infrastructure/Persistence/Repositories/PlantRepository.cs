using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Plants;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class PlantRepository(SolarXDbContext dbContext) : IPlantRepository
{
    public Task<Plant?> FindByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default) =>
        dbContext.Plants.SingleOrDefaultAsync(plant => plant.Id == id, cancellationToken);

    public Task<Plant?> FindByWorkspaceAndSlugAsync(
        Guid workspaceId,
        string slug,
        CancellationToken cancellationToken = default) =>
        dbContext.Plants.SingleOrDefaultAsync(
            plant => plant.WorkspaceId == workspaceId && plant.Slug == slug,
            cancellationToken);

    public async Task<IReadOnlyList<Plant>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default) =>
        await dbContext.Plants
            .Where(plant => plant.WorkspaceId == workspaceId)
            .OrderBy(plant => plant.Name)
            .ToListAsync(cancellationToken);

    public Task AddAsync(Plant plant, CancellationToken cancellationToken = default) =>
        dbContext.Plants.AddAsync(plant, cancellationToken).AsTask();
}
