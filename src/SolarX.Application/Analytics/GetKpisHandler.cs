using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Loss;
using SolarX.Domain.Soiling;

namespace SolarX.Application.Analytics;

/// <summary>
/// Query for the dashboard KPI cards (P4-03).
/// </summary>
public sealed record GetKpisQuery(
    Guid UserId,
    DateOnly From,
    DateOnly To,
    string? PlantId);

/// <summary>
/// Application-level KPI snapshot, mapped to the API contract by the controller.
/// </summary>
public sealed record KpisDto(
    int TotalPanels,
    double AverageSoilingRatio,
    int PanelsRequiringCleaning,
    double FleetPerformanceRatio,
    double EnergyLostKwh,
    DateTimeOffset LastUpdated,
    DeltasDto Deltas);

public sealed record DeltasDto(
    double AverageSoilingRatio,
    int PanelsRequiringCleaning,
    int PeriodDays);

/// <summary>
/// A panel "requires cleaning" when its confident soiling ratio is above the
/// LossPolicy healthy band (soiling &gt; 1 - HealthyPerformanceRatio = 0.10, i.e.
/// PR &lt; 0.90). Days below the minimum confidence are stored but excluded from
/// KPI averages.
/// </summary>
public sealed class GetKpisHandler(
    IDailyPanelSoilingRepository soilingRepository,
    IWorkspaceRepository workspaces)
{
    private const double CleaningSoilingRatioThreshold = 1.0 - LossPolicy.HealthyPerformanceRatio; // 0.10

    public async Task<Result<KpisDto>> HandleAsync(
        GetKpisQuery query,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<KpisDto>.Fail(Error.NotFound("Workspace not found for the current user."));
        }

        var periodDays = (query.To.DayNumber - query.From.DayNumber) + 1;
        var previousFrom = query.From.AddDays(-periodDays);
        var previousTo = query.From.AddDays(-1);

        var currentRows = await soilingRepository.FindByWorkspaceAndDateRange(
            workspaceId.Value, query.From, query.To, query.PlantId, cancellationToken);
        var previousRows = await soilingRepository.FindByWorkspaceAndDateRange(
            workspaceId.Value, previousFrom, previousTo, query.PlantId, cancellationToken);

        var current = Compute(query.To, currentRows);
        var previous = Compute(previousTo, previousRows);

        var dto = new KpisDto(
            current.TotalPanels,
            current.AverageSoilingRatio,
            current.PanelsRequiringCleaning,
            current.FleetPerformanceRatio,
            current.EnergyLostKwh,
            current.LastUpdated,
            new DeltasDto(
                current.AverageSoilingRatio - previous.AverageSoilingRatio,
                current.PanelsRequiringCleaning - previous.PanelsRequiringCleaning,
                periodDays));

        return Result<KpisDto>.Ok(dto);
    }

    private static KpiSnapshot Compute(DateOnly rangeEnd, IReadOnlyList<DailyPanelSoiling> rows)
    {
        var confident = rows.Where(r => r.Confidence >= SoilingPolicy.MinConfidenceForKpi).ToList();

        // Count panels with any row in the requested window, including panels represented only by low-confidence days.
        var totalPanels = rows.Select(r => r.PanelId).Distinct().Count();
        var averageSoilingRatio = confident.Any() ? confident.Average(r => r.SoilingRatio) : 0.0;
        var fleetPerformanceRatio = confident.Any() ? confident.Average(r => r.Pr) : 0.0;
        var energyLostKwh = confident.Sum(r => Math.Max(0.0, r.ExpectedKwh - r.ActualKwh));
        var panelsRequiringCleaning = confident
            .Where(r => r.SoilingRatio > CleaningSoilingRatioThreshold)
            .Select(r => r.PanelId)
            .Distinct()
            .Count();
        var lastUpdated = rows.Any()
            ? rows.Max(r => r.ComputedAt)
            : new DateTimeOffset(rangeEnd.Year, rangeEnd.Month, rangeEnd.Day, 0, 0, 0, TimeSpan.Zero);

        return new KpiSnapshot(
            totalPanels,
            averageSoilingRatio,
            panelsRequiringCleaning,
            fleetPerformanceRatio,
            energyLostKwh,
            lastUpdated);
    }

    private sealed record KpiSnapshot(
        int TotalPanels,
        double AverageSoilingRatio,
        int PanelsRequiringCleaning,
        double FleetPerformanceRatio,
        double EnergyLostKwh,
        DateTimeOffset LastUpdated);
}
