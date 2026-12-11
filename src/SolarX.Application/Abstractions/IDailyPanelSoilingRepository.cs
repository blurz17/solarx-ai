using SolarX.Application.Analytics;
using SolarX.Domain.Soiling;
namespace SolarX.Application.Abstractions;

/// <summary>
/// Materialised per-panel-per-day soiling rows. Read-only: rows are written by
/// the processing worker (P3-08 / P4-02) and the backfill job, never updated.
/// </summary>
public interface IDailyPanelSoilingRepository
{
    Task<IReadOnlyList<DailyPanelSoiling>> FindByWorkspaceAndDateRange(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        string? plantId = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<TrendPoint>> FindTrendAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        string granularity,
        string? plantId = null,
        CancellationToken cancellationToken = default);
}
