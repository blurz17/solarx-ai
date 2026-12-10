using System.Globalization;
using CsvHelper;
using CsvHelper.Configuration;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SolarX.Application.Abstractions;
using SolarX.Application.Datasets;
using SolarX.Domain.Datasets;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Infrastructure.BackgroundServices;

/// <summary>
/// Background worker that moves datasets through the state machine:
/// <c>queued → validating → validated\|invalid → processing → processed\|failed</c>.
/// The DB row is the source of truth: on startup, datasets stuck in
/// <c>queued</c> or <c>validating</c> are re-enqueued for recovery.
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
                var processingDb = processingScope.ServiceProvider.GetRequiredService<SolarXDbContext>();
                var fileStore = processingScope.ServiceProvider.GetRequiredService<IFileStore>();
                await ProcessDatasetAsync(processingDb, fileStore, datasetId, stoppingToken);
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
            .Where(d => d.Status == "queued" || d.Status == "validating")
            .ToListAsync(cancellationToken);

        foreach (var dataset in stuck)
        {
            logger.LogInformation("Recovering interrupted dataset {DatasetId} with status {Status}",
                dataset.Id, dataset.Status);
            await queue.EnqueueAsync(dataset.Id, cancellationToken);
        }
    }

    private async Task ProcessDatasetAsync(
        SolarXDbContext dbContext,
        IFileStore fileStore,
        Guid datasetId,
        CancellationToken cancellationToken)
    {
        var dataset = await dbContext.Datasets
            .SingleOrDefaultAsync(d => d.Id == datasetId, cancellationToken);
        if (dataset is null)
        {
            logger.LogWarning("Dataset {DatasetId} not found, skipping.", datasetId);
            return;
        }

        // ── Validating ──
        dataset.Status = "validating";
        dataset.Progress = 0.0;
        await dbContext.SaveChangesAsync(cancellationToken);

        var (valid, errorMessage) = await ValidateBlobAsync(fileStore, dataset, cancellationToken);
        if (!valid)
        {
            dataset.Status = "invalid";
            dataset.ErrorMessage = errorMessage;
            dataset.Progress = 1.0;
            await dbContext.SaveChangesAsync(cancellationToken);
            logger.LogInformation("Dataset {DatasetId} is invalid: {ErrorMessage}", datasetId, errorMessage);
            return;
        }

        dataset.Status = "validated";
        dataset.Progress = 1.0;
        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Dataset {DatasetId} validated.", datasetId);

        // ── Processing ──
        dataset.Status = "processing";
        dataset.Progress = 0.0;
        await dbContext.SaveChangesAsync(cancellationToken);

        // Placeholder: real processing (readings, audit, predictions) is added in P3-08.
        dataset.Status = "processed";
        dataset.Progress = 1.0;
        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation("Dataset {DatasetId} processed.", datasetId);
    }

    private async Task<(bool IsValid, string? ErrorMessage)> ValidateBlobAsync(
        IFileStore fileStore,
        Dataset dataset,
        CancellationToken cancellationToken)
    {
        try
        {
            await using var stream = await fileStore.OpenReadAsync(
                dataset.WorkspaceId, dataset.Id, cancellationToken);
            if (stream is null)
            {
                return (false, "Dataset blob could not be read from storage.");
            }

            using var reader = new StreamReader(stream, leaveOpen: true);
            var config = new CsvConfiguration(CultureInfo.InvariantCulture)
            {
                HasHeaderRecord = true,
                MissingFieldFound = null,
                HeaderValidated = null,
                BadDataFound = null,
                TrimOptions = TrimOptions.Trim,
            };
            using var csv = new CsvReader(reader, config);

            if (!await csv.ReadAsync())
            {
                return (false, "The CSV file is empty.");
            }

            csv.ReadHeader();
            if (csv.HeaderRecord is null || csv.HeaderRecord.Length == 0)
            {
                return (false, "The CSV file has no header row.");
            }

            return (true, null);
        }
        catch (Exception ex)
        {
            return (false, $"Failed to read CSV: {ex.Message}");
        }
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
