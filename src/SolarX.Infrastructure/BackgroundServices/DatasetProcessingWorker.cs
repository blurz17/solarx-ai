using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SolarX.Application.Abstractions;
using SolarX.Application.Audits;
using SolarX.Application.Datasets;
using SolarX.Domain.Audit;
using SolarX.Domain.Datasets;
using SolarX.Domain.Loss;
using SolarX.Domain.Plants;
using SolarX.Domain.Predictions;
using SolarX.Domain.Readings;
using SolarX.Domain.Soiling;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Infrastructure.BackgroundServices;

/// <summary>
/// Background worker that moves datasets through the state machine:
/// <c>queued → validating → validated\|invalid → processing → processed\|failed</c>.
/// The DB row is the source of truth: on startup, datasets stuck in
/// <c>queued</c>, <c>validating</c> or <c>processing</c> are re-enqueued.
/// </summary>
public sealed class DatasetProcessingWorker(
    DatasetProcessingQueue queue,
    IServiceScopeFactory scopeFactory,
    ILogger<DatasetProcessingWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<SolarXDbContext>();
        await RecoverAsync(dbContext, stoppingToken);

        // Backfill soiling for datasets processed before this feature existed.
        await BackfillAsync(dbContext, scope.ServiceProvider, stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            Guid datasetId;
            try
            {
                datasetId = await queue.DequeueAsync(stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }

            try
            {
                await using var processingScope = scopeFactory.CreateAsyncScope();
                await ProcessDatasetAsync(processingScope.ServiceProvider, datasetId, stoppingToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled error processing dataset {DatasetId}", datasetId);
                await using var failedScope = scopeFactory.CreateAsyncScope();
                var failedDb = failedScope.ServiceProvider.GetRequiredService<SolarXDbContext>();
                await MarkFailedAsync(failedDb, datasetId, ex.Message, stoppingToken);
            }
        }
    }

    private async Task RecoverAsync(SolarXDbContext dbContext, CancellationToken cancellationToken)
    {
        var stuck = await dbContext.Datasets
            .Where(d => d.Status == "queued" || d.Status == "validating" || d.Status == "processing")
            .ToListAsync(cancellationToken);

        foreach (var dataset in stuck)
        {
            logger.LogInformation("Recovering interrupted dataset {DatasetId} with status {Status}",
                dataset.Id, dataset.Status);
            await queue.EnqueueAsync(dataset.Id, cancellationToken);
        }
    }

    private async Task ProcessDatasetAsync(
        IServiceProvider services,
        Guid datasetId,
        CancellationToken cancellationToken)
    {
        var dbContext = services.GetRequiredService<SolarXDbContext>();
        var dataset = await dbContext.Datasets
            .SingleOrDefaultAsync(d => d.Id == datasetId, cancellationToken);
        if (dataset is null)
        {
            logger.LogWarning("Dataset {DatasetId} not found, skipping.", datasetId);
            return;
        }

        if (dataset.Status == "queued" || dataset.Status == "validating")
        {
            await ValidateDatasetAsync(services, dbContext, dataset, cancellationToken);
            if (dataset.Status == "validated" && dataset.Name == "Demo dataset")
            {
                await ProcessReadingsAndPredictionsAsync(services, dbContext, dataset, cancellationToken);
            }
        }
        else if (dataset.Status == "processing")
        {
            await ProcessReadingsAndPredictionsAsync(services, dbContext, dataset, cancellationToken);
        }
        else
        {
            logger.LogInformation("Dataset {DatasetId} already in terminal status {Status}.",
                dataset.Id, dataset.Status);
        }
    }

    // ── Validation stage ──
    private async Task ValidateDatasetAsync(
        IServiceProvider services,
        SolarXDbContext dbContext,
        Dataset dataset,
        CancellationToken cancellationToken)
    {
        dataset.Status = "validating";
        dataset.Progress = 0.0;
        await dbContext.SaveChangesAsync(cancellationToken);

        var validationService = services.GetRequiredService<IDatasetValidationService>();
        var fileStore = services.GetRequiredService<IFileStore>();

        await using var stream = await fileStore.OpenReadAsync(
            dataset.WorkspaceId, dataset.Id, cancellationToken);
        if (stream is null)
        {
            dataset.Status = "invalid";
            dataset.ErrorMessage = "Dataset blob could not be read from storage.";
            dataset.Progress = 1.0;
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("Dataset {DatasetId} is invalid: blob unreadable.", dataset.Id);
            return;
        }

        var validation = await validationService.ValidateAsync(stream, dataset.Algorithm, cancellationToken);

        foreach (var check in validation.Checks)
        {
            dbContext.DatasetChecks.Add(new DatasetCheck
            {
                Id = Guid.NewGuid(),
                DatasetId = dataset.Id,
                Code = check.Code,
                Severity = check.Severity,
                Message = check.Message,
                FixHint = check.FixHint,
                AffectedRows = check.AffectedRows,
                SampleRows = check.SampleRows is { Count: > 0 }
                    ? JsonSerializer.Serialize(check.SampleRows)
                    : null,
                CreatedAt = DateTimeOffset.UtcNow,
                CreatedByUserId = dataset.CreatedByUserId,
            });
        }

        if (validation.HasErrors)
        {
            dataset.Status = "invalid";
            dataset.ErrorMessage = string.Join("; ",
                validation.Checks.Where(c => c.Severity == "error").Select(c => c.Message));
            dataset.Progress = 1.0;
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("Dataset {DatasetId} is invalid ({CheckCount} checks, {ErrorCount} errors).",
                dataset.Id, validation.Checks.Count,
                validation.Checks.Count(c => c.Severity == "error"));
            return;
        }

        dataset.Status = "validated";
        dataset.RowCount = validation.RowCount;
        dataset.RowsAccepted = validation.RowsAccepted;
        dataset.RowsRejected = validation.RowsRejected;
        dataset.Progress = 1.0;
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Dataset {DatasetId} validated ({RowCount} rows).", dataset.Id, validation.RowCount);
    }

    // ── Processing stage: readings + audit + predictions ──
    private async Task ProcessReadingsAndPredictionsAsync(
        IServiceProvider services,
        SolarXDbContext dbContext,
        Dataset dataset,
        CancellationToken cancellationToken)
    {
        dataset.Status = "processing";
        dataset.Progress = 0.0;
        await dbContext.SaveChangesAsync(cancellationToken);

        var fileStore = services.GetRequiredService<IFileStore>();
        var csvReader = services.GetRequiredService<ICsvAuditReader>();
        var clock = services.GetRequiredService<IClock>();
        var readingRepository = services.GetRequiredService<IReadingRepository>();
        var plantRepository = services.GetRequiredService<IPlantRepository>();
        var inverterRepository = services.GetRequiredService<IInverterRepository>();
        var predictionRepository = services.GetRequiredService<IPredictionRepository>();
        var auditRunner = services.GetRequiredService<FleetAuditRunner>();

        await using var stream = await fileStore.OpenReadAsync(
            dataset.WorkspaceId, dataset.Id, cancellationToken);
        if (stream is null)
        {
            await MarkFailedAsync(dbContext, dataset.Id, "Dataset blob could not be read from storage.", cancellationToken);
            return;
        }

        var readings = await csvReader.ReadAsync(stream, cancellationToken);
        if (readings.Count == 0)
        {
            await MarkFailedAsync(dbContext, dataset.Id, "The CSV file contains no readable rows.", cancellationToken);
            return;
        }

        var now = clock.UtcNow;
        var plantMap = new Dictionary<string, Guid>();
        var inverterMap = new Dictionary<(string PlantId, string SourceKey), Guid>();
        var panelMap = new Dictionary<(string PlantId, string SourceKey), (Guid PanelId, Guid InverterId)>();
        var readingEntities = new List<Reading>(readings.Count);

        foreach (var reading in readings)
        {
            if (!plantMap.TryGetValue(reading.PlantId, out var plantId))
            {
                plantId = Guid.NewGuid();
                plantMap[reading.PlantId] = plantId;

                await plantRepository.AddAsync(new Plant
                {
                    Id = plantId,
                    WorkspaceId = dataset.WorkspaceId,
                    Name = $"Plant {reading.PlantId}",
                    Slug = $"plant-{reading.PlantId}-{Guid.NewGuid().ToString("N")[..8]}",
                    IsDemo = false,
                    CreatedAt = now,
                    CreatedByUserId = dataset.CreatedByUserId,
                }, cancellationToken);
            }

            var inverterKey = (reading.PlantId, reading.SourceKey);
            if (!inverterMap.TryGetValue(inverterKey, out var inverterId))
            {
                inverterId = Guid.NewGuid();
                inverterMap[inverterKey] = inverterId;

                var panelId = Guid.NewGuid();
                panelMap[inverterKey] = (panelId, inverterId);

                await inverterRepository.AddAsync(new Inverter
                {
                    Id = inverterId,
                    PlantId = plantId,
                    SourceKey = reading.SourceKey,
                    Name = $"Inverter {reading.SourceKey}",
                    CreatedAt = now,
                    CreatedByUserId = dataset.CreatedByUserId,
                }, cancellationToken);

                await dbContext.Panels.AddAsync(new Panel
                {
                    Id = panelId,
                    InverterId = inverterId,
                    Name = $"Panel {reading.SourceKey}",
                    PanelCount = 1,
                    CreatedAt = now,
                    CreatedByUserId = dataset.CreatedByUserId,
                }, cancellationToken);
            }

            readingEntities.Add(new Reading
            {
                Id = Guid.NewGuid(),
                PlantId = plantId,
                InverterId = inverterMap[inverterKey],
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
                CreatedByUserId = dataset.CreatedByUserId,
                DatasetId = dataset.Id,
            });
        }

        await readingRepository.AddRangeAsync(readingEntities, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        // Materialise per-panel-per-day soiling (P4-02). Non-fatal: a soiling
        // derivation problem must not prevent a dataset from being processed.
        await ComputeAndPersistSoilingAsync(
            services, dbContext, dataset, readings, panelMap, cancellationToken);

        dataset.Progress = 0.5;
        await dbContext.SaveChangesAsync(cancellationToken);

        // Run the fleet audit and persist predictions.
        var auditResult = await auditRunner.RunAsync(
            readings, dataset.Algorithm, null, cancellationToken);
        if (!auditResult.IsSuccess)
        {
            await MarkFailedAsync(dbContext, dataset.Id, auditResult.Error!.Message, cancellationToken);
            return;
        }

        var audit = auditResult.Value;
        var prediction = new Prediction
        {
            Id = Guid.NewGuid(),
            UserId = dataset.CreatedByUserId,
            WorkspaceId = dataset.WorkspaceId,
            Algorithm = audit.Algorithm.Id,
            RequestPayload = JsonSerializer.Serialize(new
            {
                datasetId = dataset.Id,
                algorithm = dataset.Algorithm,
                rowCount = readings.Count,
            }),
            ResponsePayload = JsonSerializer.Serialize(new
            {
                algorithm = audit.Algorithm.Id,
                fleetPerformanceRatio = audit.Summary.FleetPerformanceRatio,
                inverterCount = audit.Summary.InverterCount,
                averageActualKw = audit.Summary.AverageActualKw,
                averageExpectedKw = audit.Summary.AverageExpectedKw,
                averageLossKw = audit.Summary.AverageLossKw,
                inverters = audit.Inverters.Select(i => new
                {
                    i.PlantId,
                    i.SourceKey,
                    i.ActualKw,
                    i.ExpectedKw,
                    i.LossKw,
                    i.PerformanceRatio,
                    i.Status,
                }),
                dailyTrend = audit.DailyTrend.Select(d => new
                {
                    d.Date,
                    d.ActualKw,
                    d.ExpectedKw,
                    d.LossKw,
                    d.PerformanceRatio,
                }),
            }),
            CreatedAt = now,
        };

        await predictionRepository.AddAsync(prediction, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        dataset.Status = "processed";
        dataset.Progress = 1.0;
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Dataset {DatasetId} processed ({ReadingCount} readings, {InverterCount} inverters).",
            dataset.Id, readingEntities.Count, audit.Inverters.Count);
    }

    // ── P4-02: soiling materialisation ──
    private async Task ComputeAndPersistSoilingAsync(
        IServiceProvider services,
        SolarXDbContext dbContext,
        Dataset dataset,
        IReadOnlyList<AuditReading> readings,
        IReadOnlyDictionary<(string PlantId, string SourceKey), (Guid PanelId, Guid InverterId)> panelMap,
        CancellationToken cancellationToken)
    {
        var daytime = readings.Where(r => r.Irradiation >= LossPolicy.StandbyIrradiationThreshold).ToList();
        if (daytime.Count == 0)
        {
            return;
        }

        var auditRunner = services.GetRequiredService<FleetAuditRunner>();
        var clock = services.GetRequiredService<IClock>();

        var expectedPowers = await auditRunner.ExpectedPowerPerReadingAsync(
            daytime, dataset.Algorithm, null, cancellationToken);
        if (expectedPowers.Count != daytime.Count)
        {
            logger.LogWarning("Dataset {DatasetId}: expected-power count mismatch, skipping soiling.", dataset.Id);
            return;
        }

        // Skip rows already materialised (idempotent backfill / reprocess).
        var existing = await dbContext.DailyPanelSoilings
            .Where(s => s.WorkspaceId == dataset.WorkspaceId)
            .Select(s => new { s.PanelId, s.Date })
            .ToListAsync(cancellationToken);
        var existingKeys = new HashSet<(Guid, DateOnly)>(
            existing.Select(e => (e.PanelId, e.Date)));

        var now = clock.UtcNow;
        var rows = new List<DailyPanelSoiling>();

        var enriched = daytime.Zip(expectedPowers, (reading, expectedKw) =>
        {
            var hasMap = panelMap.TryGetValue((reading.PlantId, reading.SourceKey), out var map);
            return new { Reading = reading, ExpectedKw = expectedKw, HasMap = hasMap, Map = map };
        });

        var byDay = enriched
            .Where(x => x.HasMap)
            .GroupBy(x => (x.Map.PanelId, x.Map.InverterId, Date: DateOnly.FromDateTime(x.Reading.Time)));

        foreach (var group in byDay)
        {
            if (existingKeys.Contains((group.Key.PanelId, group.Key.Date))) continue;

            var items = group.ToList();
            var soilingReadings = items.Select(x => new SoilingReading(
                x.Reading.Time,
                x.Reading.Irradiation,
                x.Reading.AcPower,
                x.ExpectedKw,
                x.Reading.CloudCover)).ToList();

            var result = SoilingPolicy.Compute(soilingReadings, group.Key.Date);

            rows.Add(new DailyPanelSoiling
            {
                WorkspaceId = dataset.WorkspaceId,
                PanelId = group.Key.PanelId,
                InverterId = group.Key.InverterId,
                Date = group.Key.Date,
                Readings = result.DaytimeReadings,
                ExpectedKwh = result.ExpectedKwh,
                ActualKwh = result.ActualKwh,
                Pr = result.Pr,
                SoilingRatio = result.SoilingRatio,
                Confidence = result.Confidence,
                Suspect = result.Suspect,
                ComputedAt = now,
            });
        }

        if (rows.Count == 0)
        {
            return;
        }

        dbContext.DailyPanelSoilings.AddRange(rows);
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Dataset {DatasetId}: materialised {RowCount} daily soiling rows.",
            dataset.Id, rows.Count);
    }

    /// <summary>
    /// Backfills <see cref="DailyPanelSoiling"/> for datasets processed before this
    /// feature existed (e.g. the seeded demo dataset). Idempotent: rows already
    /// materialised are skipped.
    /// </summary>
    private async Task BackfillAsync(SolarXDbContext dbContext, IServiceProvider services, CancellationToken cancellationToken)
    {
        var processedDatasets = await dbContext.Datasets
            .Where(d => d.Status == "processed")
            .OrderBy(d => d.CreatedAt)
            .ToListAsync(cancellationToken);
        if (processedDatasets.Count == 0)
        {
            return;
        }

        var fileStore = services.GetRequiredService<IFileStore>();
        var csvReader = services.GetRequiredService<ICsvAuditReader>();

        // Rebuild the (csv plant id, source key) → (panel, inverter) lookup from
        // already-ingested plants/inverters/panels. Plant.Name is "Plant <csv id>".
        var plants = await dbContext.Plants.ToListAsync(cancellationToken);
        var plantStringById = plants.ToDictionary(
            p => p.Id,
            p => p.Name.Length > 6 ? p.Name[6..] : p.Name);
        var inverters = await dbContext.Inverters.ToListAsync(cancellationToken);
        var panels = await dbContext.Panels.ToListAsync(cancellationToken);
        var panelIdByInverter = panels.ToDictionary(p => p.InverterId, p => p.Id);

        var panelMap = new Dictionary<(string PlantId, string SourceKey), (Guid PanelId, Guid InverterId)>();
        foreach (var inverter in inverters)
        {
            if (!plantStringById.TryGetValue(inverter.PlantId, out var plantString)) continue;
            if (!panelIdByInverter.TryGetValue(inverter.Id, out var panelId)) continue;
            panelMap[(plantString, inverter.SourceKey)] = (panelId, inverter.Id);
        }

        foreach (var dataset in processedDatasets)
        {
            if (cancellationToken.IsCancellationRequested) break;

            await ComputeAndPersistSoilingAsync(
                services, dbContext, dataset,
                await ReadDatasetReadingsAsync(fileStore, csvReader, dataset, cancellationToken),
                panelMap, cancellationToken);
        }
    }

    private static async Task<IReadOnlyList<AuditReading>> ReadDatasetReadingsAsync(
        IFileStore fileStore,
        ICsvAuditReader csvReader,
        Dataset dataset,
        CancellationToken cancellationToken)
    {
        await using var stream = await fileStore.OpenReadAsync(dataset.WorkspaceId, dataset.Id, cancellationToken);
        if (stream is null) return [];
        return await csvReader.ReadAsync(stream, cancellationToken);
    }

    private async Task MarkFailedAsync(SolarXDbContext dbContext, Guid datasetId, string errorMessage, CancellationToken cancellationToken)
    {
        var dataset = await dbContext.Datasets
            .SingleOrDefaultAsync(d => d.Id == datasetId, cancellationToken);
        if (dataset is not null)
        {
            dataset.Status = "failed";
            dataset.ErrorMessage = errorMessage;
            dataset.Progress = 1.0;
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}
