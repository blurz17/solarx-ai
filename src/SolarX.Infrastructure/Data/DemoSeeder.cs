using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Audit;
using SolarX.Domain.Datasets;
using SolarX.Domain.Identity;
using SolarX.Domain.Plants;
using SolarX.Domain.Readings;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Infrastructure.Data;

/// <summary>
/// Seeds a demo workspace from the bundled <c>data/processed/test.csv</c>.
/// Idempotent: if the workspace already contains plants, seeding is skipped.
/// </summary>
public sealed class DemoSeeder(
    SolarXDbContext dbContext,
    IDemoDatasetReader demoDatasetReader,
    IClock clock) : IDemoSeeder
{
    public async Task SeedAsync(
        Guid workspaceId,
        Guid createdByUserId,
        CancellationToken cancellationToken = default)
    {
        var alreadySeeded = await dbContext.Plants
            .AnyAsync(plant => plant.WorkspaceId == workspaceId, cancellationToken);
        if (alreadySeeded)
        {
            return;
        }

        var readings = await demoDatasetReader.ReadAsync(cancellationToken);
        var now = clock.UtcNow;

        var plantMap = new Dictionary<string, Guid>();
        var inverterMap = new Dictionary<(string PlantId, string SourceKey), Guid>();

        foreach (var reading in readings)
        {
            if (!plantMap.TryGetValue(reading.PlantId, out var plantId))
            {
                plantId = Guid.NewGuid();
                plantMap[reading.PlantId] = plantId;

                await dbContext.Plants.AddAsync(new Plant
                {
                    Id = plantId,
                    WorkspaceId = workspaceId,
                    Name = $"Plant {reading.PlantId}",
                    // Plant slugs are globally unique, so each workspace needs its own suffix.
                    Slug = $"plant-{reading.PlantId}-{Guid.NewGuid().ToString("N")[..8]}",
                    IsDemo = true,
                    CreatedAt = now,
                    CreatedByUserId = createdByUserId,
                }, cancellationToken);
            }

            var inverterKey = (reading.PlantId, reading.SourceKey);
            if (!inverterMap.TryGetValue(inverterKey, out var inverterId))
            {
                inverterId = Guid.NewGuid();
                inverterMap[inverterKey] = inverterId;

                await dbContext.Inverters.AddAsync(new Inverter
                {
                    Id = inverterId,
                    PlantId = plantId,
                    SourceKey = reading.SourceKey,
                    Name = $"Inverter {reading.SourceKey}",
                    CreatedAt = now,
                    CreatedByUserId = createdByUserId,
                }, cancellationToken);

                await dbContext.Panels.AddAsync(new Panel
                {
                    Id = Guid.NewGuid(),
                    InverterId = inverterId,
                    Name = $"Panel {reading.SourceKey}",
                    PanelCount = 1,
                    CreatedAt = now,
                    CreatedByUserId = createdByUserId,
                }, cancellationToken);
            }

            await dbContext.Readings.AddAsync(new Reading
            {
                Id = Guid.NewGuid(),
                PlantId = plantId,
                InverterId = inverterId,
                SourceKey = reading.SourceKey,
                Timestamp = new DateTimeOffset(
                    DateTime.SpecifyKind(reading.Time, DateTimeKind.Utc), TimeSpan.Zero),
                AcPowerKw = reading.AcPower,
                Irradiation = reading.Irradiation,
                AmbientTemperature = reading.AmbientTemperature,
                ModuleTemperature = reading.ModuleTemperature,
                RelativeHumidity = reading.RelativeHumidity,
                CloudCover = reading.CloudCover,
                WindSpeed = reading.WindSpeed,
                CreatedAt = now,
                CreatedByUserId = createdByUserId,
            }, cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
