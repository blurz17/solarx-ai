using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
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
}
