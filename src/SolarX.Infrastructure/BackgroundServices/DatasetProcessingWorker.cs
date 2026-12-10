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
using SolarX.Domain.Plants;
using SolarX.Domain.Predictions;
using SolarX.Domain.Readings;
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
                    Slug = $"plant-{reading.PlantId}",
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
                    Id = Guid.NewGuid(),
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
                Timestamp = new DateTimeOffset(reading.Time),
                AcPowerKw = reading.AcPower,
                Irradiation = reading.Irradiation,
                AmbientTemperature = reading.AmbientTemperature,
                ModuleTemperature = reading.ModuleTemperature,
                RelativeHumidity = reading.RelativeHumidity,
                CloudCover = reading.CloudCover,
                WindSpeed = reading.WindSpeed,
                CreatedAt = now,
                CreatedByUserId = dataset.CreatedByUserId,
            });
        }

        await readingRepository.AddRangeAsync(readingEntities, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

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
