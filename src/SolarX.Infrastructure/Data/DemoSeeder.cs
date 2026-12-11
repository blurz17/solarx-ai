using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SolarX.Application.Abstractions;
using SolarX.Application.Datasets;
using SolarX.Domain.Prediction;
using SolarX.Domain.Datasets;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Infrastructure.Data;

/// <summary>
/// Seeds a demo workspace from the bundled <c>data/processed/test.csv</c>.
/// Idempotent: if the workspace already contains plants, seeding is skipped.
/// </summary>
public sealed class DemoSeeder(
    SolarXDbContext dbContext,
    IDemoDatasetReader demoDatasetReader,
    IFileStore fileStore,
    DatasetProcessingQueue queue,
    IClock clock,
    ILogger<DemoSeeder> logger) : IDemoSeeder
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

        var datasetId = Guid.NewGuid();
        string blobPath;
        string checksum;
        long byteSize;
        await using (var source = await demoDatasetReader.OpenStreamAsync(cancellationToken))
        {
            byteSize = source.CanSeek ? source.Length : 0;
            (blobPath, checksum) = await fileStore.StoreAsync(
                workspaceId, datasetId, source, cancellationToken);
        }

        // The worker is responsible for validation, readings, soiling, audit and prediction.
        // Count CSV records for the initial dataset summary; validation will set accepted rows.
        await using var countStream = await fileStore.OpenReadAsync(workspaceId, datasetId, cancellationToken);
        var rowCount = 0;
        if (countStream is not null)
        {
            using var reader = new StreamReader(countStream);
            _ = await reader.ReadLineAsync(cancellationToken); // Header.
            while (await reader.ReadLineAsync(cancellationToken) is not null)
            {
                rowCount++;
            }
        }

        var now = clock.UtcNow;
        var dataset = new Dataset
        {
            Id = datasetId,
            WorkspaceId = workspaceId,
            Name = "Demo dataset",
            Algorithm = ModelCatalog.DefaultAlgorithmId,
            Status = "queued",
            Checksum = checksum,
            BlobPath = blobPath,
            RowCount = rowCount,
            ByteSize = byteSize,
            Progress = 0,
            CreatedAt = now,
            CreatedByUserId = createdByUserId,
        };
        dbContext.Datasets.Add(dataset);
        await dbContext.SaveChangesAsync(cancellationToken);
        await queue.EnqueueAsync(datasetId, cancellationToken);
        logger.LogInformation("Queued demo dataset {DatasetId} with {RowCount} rows for workspace {WorkspaceId}.",
            datasetId, rowCount, workspaceId);
    }
}
