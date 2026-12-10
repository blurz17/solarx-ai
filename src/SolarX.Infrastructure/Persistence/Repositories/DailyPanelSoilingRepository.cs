using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Soiling;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class DailyPanelSoilingRepository(SolarXDbContext dbContext) : IDailyPanelSoilingRepository
{
    public async Task<IReadOnlyList<DailyPanelSoiling>> FindByWorkspaceAndDateRange(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        string? plantId = null,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.DailyPanelSoilings
            .Where(s => s.WorkspaceId == workspaceId && s.Date >= from && s.Date <= to);

        // plantId arrives as the plant slug (e.g. "plant-4135001"); match via the
        // panel → inverter → plant chain. DailyPanelSoiling carries no navigation
        // properties, so the join is expressed explicitly.
        if (!string.IsNullOrWhiteSpace(plantId))
        {
            query = query.Join(
                    dbContext.Panels,
                    soiling => soiling.PanelId,
                    panel => panel.Id,
                    (soiling, panel) => new { soiling, panel })
                .Join(
                    dbContext.Inverters,
                    x => x.panel.InverterId,
                    inverter => inverter.Id,
                    (x, inverter) => new { x.soiling, x.panel, inverter })
                .Join(
                    dbContext.Plants,
                    x => x.inverter.PlantId,
                    plant => plant.Id,
                    (x, plant) => new { x.soiling, plant })
                .Where(x => x.plant.Slug == plantId)
                .Select(x => x.soiling);
        }

        return await query
            .OrderBy(s => s.Date)
            .ThenBy(s => s.PanelId)
            .ToListAsync(cancellationToken);
    }
}
