using Microsoft.Extensions.Options;
using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Application.Recommendations;
using SolarX.Domain.Identity;
using SolarX.Domain.Recommendations;
using SolarX.Domain.Soiling;
using SolarX.Domain.Plants;

namespace SolarX.Application.Recommendations;

/// <summary>
/// Query for ranked cleaning recommendations (P5-02).
/// </summary>
public sealed record GetCleaningRecommendationsQuery(
    Guid UserId,
    string? PlantId,
    int Limit,
    string? Band);

public sealed record CleaningRecommendationsDto(
    string GeneratedAt,
    CleaningRecommendationsSummaryDto Summary,
    IReadOnlyList<CleaningRecommendationDto> Items);

public sealed record CleaningRecommendationsSummaryDto(
    int Urgent,
    int Soon,
    int Monitor,
    int Ok,
    double TotalRecoverableKwh);

public sealed record CleaningRecommendationDto(
    Guid PanelId,
    string InverterKey,
    string PlantName,
    double SoilingRatio,
    double LossPercent,
    double Trend,
    double Priority,
    string Band,
    string Reason,
    double RecoverableKwh,
    double? EstimatedSaving,
    string? Currency,
    DateOnly? LastCleanedAt,
    double Confidence);

/// <summary>
/// Ranked panels by cleaning need, derived from the latest per-panel soiling
/// ratio and the last cleaning acknowledgement. Band thresholds come from
/// <see cref="CleaningOptions"/> (documented defaults in
/// <see cref="CleaningPolicy"/>, sourced from configuration).
/// </summary>
public sealed class GetCleaningRecommendationsHandler(
    IWorkspaceRepository workspaces,
    IPlantRepository plants,
    IInverterRepository inverters,
    IDailyPanelSoilingRepository soiling,
    IPanelCleaningEventRepository cleaningEvents,
    IClock clock,
    IOptions<CleaningOptions> options)
{
    private const int LookbackDays = 90;
    private const double PrioritySoilingWeight = 40.0;
    private const double PriorityDaysWeight = 1.0;
    private const double PriorityTrendWeight = 10.0;

    public async Task<Result<CleaningRecommendationsDto>> HandleAsync(
        GetCleaningRecommendationsQuery query,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<CleaningRecommendationsDto>.Fail(
                Error.NotFound("Workspace not found for the current user."));
        }

        var limit = Math.Clamp(query.Limit, 1, 200);
        var bandFilter = string.IsNullOrWhiteSpace(query.Band) ? null : query.Band.Trim().ToLowerInvariant();
        var opts = options.Value;

        var plantEntities = await plants.FindByWorkspaceAsync(workspaceId.Value, cancellationToken);
        var panelInfos = new List<(Guid PanelId, string InverterKey, string PlantName, string PanelName)>();
        foreach (var plant in plantEntities)
        {
            if (!string.IsNullOrWhiteSpace(query.PlantId) &&
                !string.Equals(plant.Id.ToString(), query.PlantId, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var plantInverters = await inverters.FindByPlantAsync(plant.Id, cancellationToken);
            foreach (var inverter in plantInverters)
            {
                var inverterPanels = await inverters.FindPanelsByInverterAsync(inverter.Id, cancellationToken);
                foreach (var panel in inverterPanels)
                {
                    panelInfos.Add((panel.Id, inverter.SourceKey, plant.Name, panel.Name));
                }
            }
        }

        var from = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-LookbackDays);
        var to = DateOnly.FromDateTime(DateTime.UtcNow);
        var soilingRows = await soiling.FindByWorkspaceAndDateRange(
            workspaceId.Value, from, to, null, cancellationToken);
        var latestSoiling = new Dictionary<Guid, DailyPanelSoiling>();
        foreach (var row in soilingRows)
        {
            if (!latestSoiling.TryGetValue(row.PanelId, out var current) ||
                row.Date > current.Date)
            {
                latestSoiling[row.PanelId] = row;
            }
        }

        var events = await cleaningEvents.FindByWorkspaceAsync(workspaceId.Value, cancellationToken);
        var lastClean = new Dictionary<Guid, PanelCleaningEvent>();
        foreach (var evt in events)
        {
            if (!lastClean.TryGetValue(evt.PanelId, out var current) ||
                evt.CleanedAt > current.CleanedAt)
            {
                lastClean[evt.PanelId] = evt;
            }
        }

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var items = new List<CleaningRecommendationDto>();
        foreach (var (panelId, inverterKey, plantName, _) in panelInfos)
        {
            var soiling = latestSoiling.TryGetValue(panelId, out var s) ? s : null;
            var soilingRatio = soiling?.SoilingRatio ?? 0.0;
            var confidence = soiling?.Confidence ?? 0.0;

            var clean = lastClean.TryGetValue(panelId, out var c) ? c : null;
            var lastCleanedAt = clean?.CleanedAt;
            var daysSinceClean = lastCleanedAt is { } cleaned
                ? (today.DayNumber - cleaned.DayNumber)
                : (int?)null;

            var lossPercent = Math.Clamp(soilingRatio * 100.0, 0.0, 100.0);
            var trend = soiling is { } s2 && latestSoiling.Count > 0
                ? TrendFor(panelId, soilingRows)
                : 0.0;
            var band = CleaningPolicy.ClassifyBand(
                soilingRatio,
                daysSinceClean,
                opts.UrgentSoilingRatioThreshold,
                opts.SoonSoilingRatioThreshold,
                opts.MonitorSoilingRatioThreshold,
                opts.UrgentDaysSinceClean);

            var priority = Math.Clamp(
                soilingRatio * PrioritySoilingWeight +
                (daysSinceClean ?? 0) * PriorityDaysWeight +
                Math.Max(trend, 0.0) * PriorityTrendWeight,
                0.0, 100.0);

            var recoverableKwh = soilingRatio * CleaningPolicy.NominalDailyKwhPerPanel;

            var reason = ReasonFor(band, soilingRatio, daysSinceClean);

            if (bandFilter is not null && !string.Equals(band, bandFilter, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            items.Add(new CleaningRecommendationDto(
                panelId,
                inverterKey,
                plantName,
                soilingRatio,
                lossPercent,
                trend,
                priority,
                band,
                reason,
                recoverableKwh,
                null,
                null,
                lastCleanedAt,
                confidence));
        }

        items.Sort((a, b) => b.Priority.CompareTo(a.Priority));
        var paged = items.Take(limit).ToList();

        var summary = new CleaningRecommendationsSummaryDto(
            items.Count(i => i.Band == "urgent"),
            items.Count(i => i.Band == "soon"),
            items.Count(i => i.Band == "monitor"),
            items.Count(i => i.Band == "ok"),
            paged.Sum(i => i.RecoverableKwh));

        return Result<CleaningRecommendationsDto>.Ok(
            new CleaningRecommendationsDto(
                clock.UtcNow.ToString("o"),
                summary,
                paged));
    }

    private static double TrendFor(Guid panelId, IReadOnlyList<DailyPanelSoiling> allRows)
    {
        var panelRows = allRows
            .Where(r => r.PanelId == panelId)
            .OrderByDescending(r => r.Date)
            .Take(2)
            .ToList();
        if (panelRows.Count < 2)
        {
            return 0.0;
        }

        return panelRows[0].SoilingRatio - panelRows[1].SoilingRatio;
    }

    private static string ReasonFor(string band, double soilingRatio, int? daysSinceClean)
    {
        return band switch
        {
            "urgent" => daysSinceClean is { } days && days > CleaningPolicy.UrgentDaysSinceClean
                ? $"Soiling {soilingRatio:P0} and overdue for cleaning ({days} days since last wash)."
                : $"Heavy soiling ({soilingRatio:P0}); schedule panel washing.",
            "soon" => $"Soiling above the cleaning threshold ({soilingRatio:P0}); schedule washing.",
            "monitor" => $"Mild soiling ({soilingRatio:P0}); re-check at the next review.",
            _ => "No cleaning needed.",
        };
    }
}

/// <summary>
/// Command for recording that a panel was cleaned (P5-03).
/// </summary>
public sealed record AcknowledgeCleaningCommand(
    Guid UserId,
    Guid PanelId,
    DateOnly CleanedAt,
    string? Note);

public sealed record AcknowledgeCleaningDto(Guid PanelId, DateOnly LastCleanedAt);

public sealed class AcknowledgeCleaningHandler(
    IWorkspaceRepository workspaces,
    IPlantRepository plants,
    IInverterRepository inverters,
    IDailyPanelSoilingRepository soiling,
    IPanelCleaningEventRepository cleaningEvents,
    IClock clock,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<AcknowledgeCleaningDto>> HandleAsync(
        AcknowledgeCleaningCommand command,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(command.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<AcknowledgeCleaningDto>.Fail(
                Error.NotFound("Workspace not found for the current user."));
        }

        var panel = await FindPanelInWorkspaceAsync(
            workspaceId.Value, command.PanelId, cancellationToken);
        if (panel is null)
        {
            return Result<AcknowledgeCleaningDto>.Fail(
                Error.NotFound("Panel not found in the current workspace."));
        }

        var from = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-LookbackDays);
        var to = DateOnly.FromDateTime(DateTime.UtcNow);
        var rows = await soiling.FindByWorkspaceAndDateRange(
            workspaceId.Value, from, to, null, cancellationToken);
        var latest = rows
            .Where(r => r.PanelId == command.PanelId)
            .OrderByDescending(r => r.Date)
            .FirstOrDefault();

        var cleaningEvent = new PanelCleaningEvent
        {
            Id = Guid.NewGuid(),
            WorkspaceId = workspaceId.Value,
            PanelId = command.PanelId,
            CleanedAt = command.CleanedAt,
            Note = string.IsNullOrWhiteSpace(command.Note) ? null : command.Note.Trim(),
            ByUserId = command.UserId,
            SoilingRatioBefore = latest?.SoilingRatio ?? 0.0,
            CreatedAt = clock.UtcNow,
        };

        await cleaningEvents.AddAsync(cleaningEvent, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        return Result<AcknowledgeCleaningDto>.Ok(
            new AcknowledgeCleaningDto(command.PanelId, command.CleanedAt));
    }

    private const int LookbackDays = 90;

    private async Task<Panel?> FindPanelInWorkspaceAsync(
        Guid workspaceId,
        Guid panelId,
        CancellationToken cancellationToken)
    {
        var plantEntities = await plants.FindByWorkspaceAsync(workspaceId, cancellationToken);
        foreach (var plant in plantEntities)
        {
            var plantInverters = await inverters.FindByPlantAsync(plant.Id, cancellationToken);
            foreach (var inverter in plantInverters)
            {
                var inverterPanels = await inverters.FindPanelsByInverterAsync(inverter.Id, cancellationToken);
                var found = inverterPanels.FirstOrDefault(p => p.Id == panelId);
                if (found is not null)
                {
                    return found;
                }
            }
        }

        return null;
    }
}

/// <summary>
/// Query for the cleaning log (P5-04).
/// </summary>
public sealed record GetCleaningHistoryQuery(
    Guid UserId,
    Guid? PanelId,
    int Page);

public sealed record CleaningHistoryDto(IReadOnlyList<CleaningHistoryItemDto> Items);

public sealed record CleaningHistoryItemDto(
    Guid PanelId,
    DateOnly CleanedAt,
    string? Note,
    string? By,
    double? SoilingRatioBefore);

public sealed class GetCleaningHistoryHandler(
    IWorkspaceRepository workspaces,
    IPanelCleaningEventRepository cleaningEvents,
    IUserRepository users)
{
    private const int PageSize = 20;

    public async Task<Result<CleaningHistoryDto>> HandleAsync(
        GetCleaningHistoryQuery query,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<CleaningHistoryDto>.Fail(
                Error.NotFound("Workspace not found for the current user."));
        }

        var events = await cleaningEvents.FindByWorkspaceAsync(workspaceId.Value, cancellationToken);
        if (query.PanelId is { } panelId)
        {
            events = events.Where(e => e.PanelId == panelId).ToList();
        }

        var ordered = events
            .OrderByDescending(e => e.CleanedAt)
            .ThenByDescending(e => e.CreatedAt)
            .Skip((query.Page - 1) * PageSize)
            .Take(PageSize)
            .ToList();

        var byUserIds = ordered
            .Where(e => e.ByUserId is not null)
            .Select(e => e.ByUserId!.Value)
            .Distinct()
            .ToList();
        var byNames = new Dictionary<Guid, string>();
        foreach (var byUserId in byUserIds)
        {
            var user = await users.FindByIdAsync(byUserId, cancellationToken);
            byNames[byUserId] = user?.DisplayName ?? byUserId.ToString();
        }

        var items = ordered.Select(e => new CleaningHistoryItemDto(
            e.PanelId,
            e.CleanedAt,
            e.Note,
            e.ByUserId is { } byUserId && byNames.TryGetValue(byUserId, out var by)
                ? by
                : null,
            e.SoilingRatioBefore)).ToList();

        return Result<CleaningHistoryDto>.Ok(new CleaningHistoryDto(items));
    }
}
