using SolarX.Application.Abstractions;
using SolarX.Application.Common;

namespace SolarX.Application.Datasets;

/// <summary>
/// Handler for <see cref="ProcessDatasetCommand"/>. Transitions a validated
/// dataset to <c>processing</c> and enqueues it for the background worker,
/// which persists readings, runs the fleet audit, and stores predictions.
/// </summary>
public sealed class ProcessDatasetHandler(
    IDatasetRepository datasetRepository,
    DatasetProcessingQueue queue,
    IUnitOfWork unitOfWork)
{
    public async Task<Result<DatasetProcessResult>> HandleAsync(
        ProcessDatasetCommand command,
        CancellationToken cancellationToken = default)
    {
        var dataset = await datasetRepository.FindByIdAsync(command.DatasetId, cancellationToken);
        if (dataset is null)
        {
            return Result<DatasetProcessResult>.Fail(Error.NotFound("Dataset not found."));
        }

        if (dataset.WorkspaceId != command.WorkspaceId)
        {
            return Result<DatasetProcessResult>.Fail(Error.NotFound("Dataset not found."));
        }

        if (dataset.Status != "validated")
        {
            return Result<DatasetProcessResult>.Fail(
                new Error("validation_failed", "Dataset must be in 'validated' status before processing."));
        }

        dataset.Status = "processing";
        dataset.Progress = 0.0;
        await unitOfWork.SaveChangesAsync(cancellationToken);

        await queue.EnqueueAsync(dataset.Id, cancellationToken);

        return Result<DatasetProcessResult>.Ok(
            new DatasetProcessResult(dataset.Id.ToString(), dataset.Status));
    }
}
