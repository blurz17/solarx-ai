using Microsoft.EntityFrameworkCore;
using Npgsql;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Domain.Readings;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class ReadingRepository(SolarXDbContext dbContext) : IReadingRepository
{
    public Task AddRangeAsync(
        IReadOnlyList<Reading> readings,
        CancellationToken cancellationToken = default)
    {
        foreach (var reading in readings)
        {
            dbContext.Readings.Add(reading);
        }

        return Task.CompletedTask;
    }

    public async Task<IReadOnlyList<Reading>> FindByPlantAndTimeRangeAsync(
        Guid plantId,
        DateTimeOffset from,
        DateTimeOffset to,
        CancellationToken cancellationToken = default) =>
        await dbContext.Readings
            .Where(reading => reading.PlantId == plantId && reading.Timestamp >= from && reading.Timestamp <= to)
            .OrderBy(reading => reading.Timestamp)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<double>> FindFeatureValuesAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        string feature,
        string? plantId = null,
        CancellationToken cancellationToken = default)
    {
        var fromUtc = from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var toUtc = to.ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);

        var query = dbContext.Readings
            .Join(dbContext.Plants,
                reading => reading.PlantId,
                plant => plant.Id,
                (reading, plant) => new { reading, plant })
            .Where(x => x.plant.WorkspaceId == workspaceId
                && x.reading.Timestamp >= fromUtc
                && x.reading.Timestamp <= toUtc);

        if (!string.IsNullOrWhiteSpace(plantId))
        {
            query = query.Where(x => x.plant.Slug == plantId);
        }

        return feature switch
        {
            "irradiation" => await query.Select(x => x.reading.Irradiation).ToListAsync(cancellationToken),
            "moduleTemperature" => await query.Select(x => x.reading.ModuleTemperature).ToListAsync(cancellationToken),
            "ambientTemperature" => await query.Select(x => x.reading.AmbientTemperature).ToListAsync(cancellationToken),
            "relativeHumidity" => await query.Select(x => x.reading.RelativeHumidity).ToListAsync(cancellationToken),
            "cloudCover" => await query.Select(x => x.reading.CloudCover).ToListAsync(cancellationToken),
            "windSpeed" => await query.Select(x => x.reading.WindSpeed).ToListAsync(cancellationToken),
            "hour" => await query.Select(x => (double)x.reading.Timestamp.Hour).ToListAsync(cancellationToken),
            _ => throw new ArgumentOutOfRangeException(nameof(feature), feature, "Unknown feature"),
        };
    }

    public async Task<(DateOnly? From, DateOnly? To)> FindProcessedDatasetDateRangeAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default)
    {
        var bounds = await dbContext.Readings
            .Where(reading => reading.DatasetId != null
                && dbContext.Datasets.Any(dataset => dataset.Id == reading.DatasetId
                    && dataset.WorkspaceId == workspaceId
                    && dataset.Status == "processed"
                    && dataset.DeletedAt == null)
                && dbContext.Plants.Any(plant => plant.Id == reading.PlantId && plant.WorkspaceId == workspaceId))
            .GroupBy(_ => 1)
            .Select(group => new
            {
                From = group.Min(reading => reading.Timestamp),
                To = group.Max(reading => reading.Timestamp),
            })
            .SingleOrDefaultAsync(cancellationToken);

        return bounds is null
            ? (null, null)
            : (DateOnly.FromDateTime(bounds.From.UtcDateTime), DateOnly.FromDateTime(bounds.To.UtcDateTime));
    }

    public async Task<IReadOnlyList<Reading>> FindByWorkspaceAndTimeRangeAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        string? plantId = null,
        CancellationToken cancellationToken = default)
    {
        var fromUtc = from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var toUtc = to.ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);

        var query = dbContext.Readings
            .Join(dbContext.Plants,
                reading => reading.PlantId,
                plant => plant.Id,
                (reading, plant) => new { reading, plant })
            .Where(x => x.plant.WorkspaceId == workspaceId
                && x.reading.Timestamp >= fromUtc
                && x.reading.Timestamp <= toUtc);

        if (!string.IsNullOrWhiteSpace(plantId))
        {
            query = query.Where(x => x.plant.Slug == plantId);
        }

        return await query
            .Select(x => x.reading)
            .OrderBy(reading => reading.Timestamp)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Reading>> FindByDatasetAsync(
        Guid datasetId,
        CancellationToken cancellationToken = default) =>
        await dbContext.Readings
            .Where(reading => reading.DatasetId == datasetId)
            .OrderBy(reading => reading.Timestamp)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<QuartileDto>> FindQuartilesAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        IReadOnlyList<string> features,
        string? plantId = null,
        CancellationToken cancellationToken = default)
    {
        var fromUtc = from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var toUtc = to.ToDateTime(TimeOnly.MaxValue, DateTimeKind.Utc);

        var plantWhere = string.Empty;
        var parameters = new List<NpgsqlParameter>
        {
            new("@p0", workspaceId),
            new("@p1", fromUtc),
            new("@p2", toUtc),
        };
        var paramIndex = 3;
        if (!string.IsNullOrWhiteSpace(plantId))
        {
            plantWhere = $"AND p.\"slug\" = @p{paramIndex++}";
            parameters.Add(new NpgsqlParameter($"@p{paramIndex - 1}", plantId));
        }

        var results = new List<QuartileDto>(features.Count);

        foreach (var feature in features)
        {
            var expr = QuartileFeatureExpression(feature);

            var aggregateSql = $$"""
                SELECT MIN(x) AS "Min", MAX(x) AS "Max",
                       percentile_cont(0.25) WITHIN GROUP (ORDER BY x) AS "Q1",
                       percentile_cont(0.5) WITHIN GROUP (ORDER BY x) AS "Median",
                       percentile_cont(0.75) WITHIN GROUP (ORDER BY x) AS "Q3"
                FROM (
                    SELECT {{expr}} AS x
                    FROM readings r
                    JOIN plants p ON r."plant_id" = p."id"
                    WHERE p."workspace_id" = @p0
                      AND r."timestamp" >= @p1
                      AND r."timestamp" <= @p2
                      {{plantWhere}}
                      AND {{expr}} IS NOT NULL
                ) sub
                """;

            var aggregates = await dbContext.Database
                .SqlQueryRaw<QuartileAggregateRow>(aggregateSql, parameters.ToArray())
                .ToListAsync(cancellationToken);

            var aggregate = aggregates.FirstOrDefault();

            if (aggregate is null || aggregate.Min is null)
            {
                results.Add(new QuartileDto(feature, 0, 0, 0, 0, 0, 0, 0, []));
                continue;
            }

            // With a non-null Min, at least one filtered value contributed to all aggregates.
            var min = aggregate.Min.Value;
            var q1 = aggregate.Q1!.Value;
            var median = aggregate.Median!.Value;
            var q3 = aggregate.Q3!.Value;
            var max = aggregate.Max!.Value;
            var iqr = q3 - q1;
            var lower = q1 - 1.5 * iqr;
            var upper = q3 + 1.5 * iqr;

            var outlierParameters = parameters.Concat(
                new[] { new NpgsqlParameter("@lower", lower), new NpgsqlParameter("@upper", upper) })
                .ToArray();

            var whiskerSql = $$"""
                SELECT MIN(x) FILTER (WHERE x >= @lower AND x <= @upper) AS "WhiskerMin",
                       MAX(x) FILTER (WHERE x >= @lower AND x <= @upper) AS "WhiskerMax"
                FROM (
                    SELECT {{expr}} AS x
                    FROM readings r
                    JOIN plants p ON r."plant_id" = p."id"
                    WHERE p."workspace_id" = @p0
                      AND r."timestamp" >= @p1
                      AND r."timestamp" <= @p2
                      {{plantWhere}}
                      AND {{expr}} IS NOT NULL
                ) sub
                """;

            var whiskers = await dbContext.Database
                .SqlQueryRaw<QuartileWhiskerRow>(whiskerSql, outlierParameters)
                .FirstOrDefaultAsync(cancellationToken);

            var outlierSql = $$"""
                SELECT x
                FROM (
                    SELECT {{expr}} AS x
                    FROM readings r
                    JOIN plants p ON r."plant_id" = p."id"
                    WHERE p."workspace_id" = @p0
                      AND r."timestamp" >= @p1
                      AND r."timestamp" <= @p2
                      {{plantWhere}}
                      AND {{expr}} IS NOT NULL
                ) sub
                WHERE x < @lower OR x > @upper
                ORDER BY x
                """;

            var outliers = await dbContext.Database
                .SqlQueryRaw<double>(outlierSql, outlierParameters)
                .ToListAsync(cancellationToken);

            results.Add(new QuartileDto(
                feature,
                min,
                whiskers?.WhiskerMin ?? min,
                q1,
                median,
                q3,
                whiskers?.WhiskerMax ?? max,
                max,
                outliers));
        }

        return results;
    }

    private static string QuartileFeatureExpression(string feature) => feature switch
    {
        "irradiation" => "r.\"irradiation\"",
        "moduleTemperature" => "r.\"module_temperature\"",
        "ambientTemperature" => "r.\"ambient_temperature\"",
        "relativeHumidity" => "r.\"relative_humidity\"",
        "tempDiff" => "r.\"module_temperature\" - r.\"ambient_temperature\"",
        "cloudCover" => "r.\"cloud_cover\"",
        "windSpeed" => "r.\"wind_speed\"",
        _ => throw new ArgumentOutOfRangeException(nameof(feature), feature, "Unknown feature"),
    };

    private sealed record QuartileAggregateRow(
        double? Min,
        double? Q1,
        double? Median,
        double? Q3,
        double? Max);

    private sealed record QuartileWhiskerRow(double? WhiskerMin, double? WhiskerMax);
}
