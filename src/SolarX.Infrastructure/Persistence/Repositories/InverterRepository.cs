using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Plants;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class InverterRepository(SolarXDbContext dbContext) : IInverterRepository
{
    public async Task<IReadOnlyList<Inverter>> FindByPlantAsync(
        Guid plantId,
        CancellationToken cancellationToken = default) =>
        await dbContext.Inverters
            .Where(inverter => inverter.PlantId == plantId)
            .OrderBy(inverter => inverter.SourceKey)
            .ToListAsync(cancellationToken);

    public Task<int> GetPanelCountAsync(
        Guid inverterId,
        CancellationToken cancellationToken = default) =>
        dbContext.Panels.CountAsync(panel => panel.InverterId == inverterId, cancellationToken);

    public async Task<IReadOnlyList<Panel>> FindPanelsByInverterAsync(
        Guid inverterId,
        CancellationToken cancellationToken = default) =>
        await dbContext.Panels
            .Where(panel => panel.InverterId == inverterId)
            .OrderBy(panel => panel.Name)
            .ToListAsync(cancellationToken);

    public Task AddAsync(Inverter inverter, CancellationToken cancellationToken = default) =>
        dbContext.Inverters.AddAsync(inverter, cancellationToken).AsTask();
}
