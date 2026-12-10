using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Datasets;

namespace SolarX.Application.Datasets;

public sealed class UploadDatasetHandler(
    IDatasetRepository datasetRepository,
    IFileStore fileStore,
    DatasetProcessingQueue queue,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<DatasetUploadResult>> HandleAsync(
        UploadDatasetCommand command,
        CancellationToken cancellationToken = default)
    {
        if (command.Content is null || command.Content.Length == 0)
        {
            return Result<DatasetUploadResult>.Fail(
                Error.Validation("file", "A non-empty CSV file is required."));
        }

        if (!string.Equals(Path.GetExtension(command.FileName), ".csv",
                StringComparison.OrdinalIgnoreCase))
        {
            return Result<DatasetUploadResult>.Fail(
                new Error("unsupported_media_type", "Only .csv files are supported."));
        }

        var datasetId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        var (blobPath, checksum) = await fileStore.StoreAsync(
            command.WorkspaceId, datasetId, command.Content, cancellationToken);

        var dataset = new Dataset
        {
            Id = datasetId,
            WorkspaceId = command.WorkspaceId,
            Name = command.FileName,
            Algorithm = command.Algorithm,
            Status = "queued",
            Checksum = checksum,
            BlobPath = blobPath,
            RowCount = 0,
            ByteSize = command.ByteSize,
            Progress = 0.0,
            ErrorMessage = null,
            CreatedAt = now,
            CreatedByUserId = command.UserId,
        };

        await datasetRepository.AddAsync(dataset, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        // Enqueue for background validation + processing.
        await queue.EnqueueAsync(datasetId, cancellationToken);

        return Result<DatasetUploadResult>.Ok(
            new DatasetUploadResult(dataset.Id.ToString(), dataset.Status));
    }
}
