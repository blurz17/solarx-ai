using Microsoft.EntityFrameworkCore;
using Npgsql;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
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

    /// <summary>
    /// Aggregated soiling-trend points for the soiling chart (P4-04).
    /// Percentiles are computed in PostgreSQL with <c>percentile_cont</c> so the
    /// API and any direct SQL test use the same code path.
    /// </summary>
    public async Task<IReadOnlyList<TrendPoint>> FindTrendAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        string granularity,
        string? plantId = null,
        CancellationToken cancellationToken = default)
    {
        var weekly = string.Equals(granularity, "week", StringComparison.OrdinalIgnoreCase);
        var bucketExpr = weekly
            ? "(@p1::date + ((dps.\"date\" - @p1::date) / 7) * 7)"
            : "dps.\"date\"";
        var interval = weekly ? "7 days" : "1 day";

        var parameters = new List<NpgsqlParameter>
        {
            new("@p0", workspaceId),
            new("@p1", from),
            new("@p2", to),
        };

        var plantJoin = string.Empty;
        var plantCondition = string.Empty;
        if (!string.IsNullOrWhiteSpace(plantId))
        {
            plantJoin = """
                JOIN panels p ON dps.panel_id = p.id
                JOIN inverters i ON p.inverter_id = i.id
                JOIN plants pl ON i.plant_id = pl.id
                """;
            plantCondition = "AND pl.slug = @p3";
            parameters.Add(new NpgsqlParameter("@p3", plantId));
        }

        var sql = $$"""
            WITH buckets AS (
                SELECT generate_series(@p1::date, @p2::date, interval '{{interval}}')::date AS "BucketDate"
            ), aggregated AS (
                SELECT {{bucketExpr}} AS "BucketDate",
                       AVG(dps.soiling_ratio) FILTER (WHERE dps.confidence >= 0.5) AS "AverageSoilingRatio",
                       percentile_cont(0.90) WITHIN GROUP (ORDER BY dps.soiling_ratio)
                           FILTER (WHERE dps.confidence >= 0.5) AS "P90SoilingRatio",
                       COUNT(DISTINCT dps.panel_id) FILTER (
                           WHERE dps.confidence >= 0.5 AND dps.soiling_ratio > 0.10) AS "PanelsRequiringCleaning",
                       AVG(dps.confidence) AS "Confidence"
                FROM daily_panel_soiling dps
                {{plantJoin}}
                WHERE dps.workspace_id = @p0
                  AND dps."date" >= @p1
                  AND dps."date" <= @p2
                  {{plantCondition}}
                GROUP BY "BucketDate"
            )
            SELECT buckets."BucketDate",
                   aggregated."AverageSoilingRatio",
                   aggregated."P90SoilingRatio",
                   COALESCE(aggregated."PanelsRequiringCleaning", 0) AS "PanelsRequiringCleaning",
                   COALESCE(aggregated."Confidence", 0.0) AS "Confidence"
            FROM buckets
            LEFT JOIN aggregated USING ("BucketDate")
            ORDER BY buckets."BucketDate"
            """;

        var rows = await dbContext.Database
            .SqlQueryRaw<TrendPointRow>(sql, parameters.ToArray())
            .ToListAsync(cancellationToken);

        return rows.Select(r => new TrendPoint(
            r.BucketDate,
            r.AverageSoilingRatio,
            r.P90SoilingRatio,
            r.PanelsRequiringCleaning ?? 0,
            r.Confidence ?? 0.0)).ToList();
    }

    private sealed record TrendPointRow(
        DateOnly BucketDate,
        double? AverageSoilingRatio,
        double? P90SoilingRatio,
        int? PanelsRequiringCleaning,
        double? Confidence);
}
