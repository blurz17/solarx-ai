using SolarX.Domain.Recommendations;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Cleaning acknowledgements / cleaning log. One row per panel cleaned.
/// </summary>
public interface IPanelCleaningEventRepository
{
    Task AddAsync(
        PanelCleaningEvent cleaningEvent,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PanelCleaningEvent>> FindByPanelAsync(
        Guid panelId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PanelCleaningEvent>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default);
}
