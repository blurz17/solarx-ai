using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Recommendations;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class PanelCleaningEventRepository(SolarXDbContext dbContext) : IPanelCleaningEventRepository
{
    public Task AddAsync(
        PanelCleaningEvent cleaningEvent,
        CancellationToken cancellationToken = default) =>
        dbContext.PanelCleaningEvents.AddAsync(cleaningEvent, cancellationToken).AsTask();

    public async Task<IReadOnlyList<PanelCleaningEvent>> FindByPanelAsync(
        Guid panelId,
        CancellationToken cancellationToken = default) =>
        await dbContext.PanelCleaningEvents
            .Where(evt => evt.PanelId == panelId)
            .OrderByDescending(evt => evt.CleanedAt)
            .ThenByDescending(evt => evt.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<PanelCleaningEvent>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default) =>
        await dbContext.PanelCleaningEvents
            .Where(evt => evt.WorkspaceId == workspaceId)
            .OrderByDescending(evt => evt.CleanedAt)
            .ThenByDescending(evt => evt.CreatedAt)
            .ToListAsync(cancellationToken);
}
