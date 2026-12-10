using SolarX.Application.Abstractions;
using SolarX.Application.Common;

namespace SolarX.Application.Datasets;

/// <summary>
/// Handler for <see cref="ReprocessDatasetCommand"/>. Updates the dataset's
/// algorithm and re-queues it for background validation + processing.
/// </summary>
public sealed class ReprocessDatasetHandler(
    IDatasetRepository datasetRepository,
    DatasetProcessingQueue queue,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<DatasetReprocessResult>> HandleAsync(
        ReprocessDatasetCommand command,
        CancellationToken cancellationToken = default)
    {
        var dataset = await datasetRepository.FindByIdAsync(command.DatasetId, cancellationToken);
        if (dataset is null)
        {
            return Result<DatasetReprocessResult>.Fail(Error.NotFound("Dataset not found."));
        }

        if (dataset.WorkspaceId != command.WorkspaceId)
        {
            return Result<DatasetReprocessResult>.Fail(Error.NotFound("Dataset not found."));
        }

        if (dataset.DeletedAt is not null)
        {
            return Result<DatasetReprocessResult>.Fail(Error.NotFound("Dataset not found."));
        }

        dataset.Algorithm = command.Algorithm;
        dataset.Status = "queued";
        dataset.Progress = 0.0;
        dataset.ErrorMessage = null;

        await unitOfWork.SaveChangesAsync(cancellationToken);

        await queue.EnqueueAsync(dataset.Id, cancellationToken);

        return Result<DatasetReprocessResult>.Ok(
            new DatasetReprocessResult(dataset.Id.ToString(), dataset.Status));
    }
}
