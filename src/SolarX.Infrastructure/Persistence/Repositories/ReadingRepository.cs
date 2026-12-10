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
}
