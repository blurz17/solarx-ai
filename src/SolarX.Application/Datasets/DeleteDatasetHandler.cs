using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Application.Workspaces;

namespace SolarX.Application.Datasets;

/// <summary>
/// Command to soft-delete a dataset and remove its blob.
/// </summary>
public sealed record DeleteDatasetCommand(
    Guid DatasetId,
    Guid UserId,
    Guid WorkspaceId);

/// <summary>
/// Handler for <see cref="DeleteDatasetCommand"/>. Soft-deletes the dataset
/// (sets <c>deleted_at</c>) and removes the blob from storage.
/// </summary>
public sealed class DeleteDatasetHandler(
    IDatasetRepository datasetRepository,
    IFileStore fileStore,
    IUnitOfWork unitOfWork)
{
    public async Task<Result> HandleAsync(
        DeleteDatasetCommand command,
        CancellationToken cancellationToken = default)
    {
        var dataset = await datasetRepository.FindByIdAsync(command.DatasetId, cancellationToken);
        if (dataset is null)
        {
            return Result.Fail(Error.NotFound("Dataset not found."));
        }

        if (dataset.WorkspaceId != command.WorkspaceId)
        {
            return Result.Fail(Error.NotFound("Dataset not found."));
        }

        if (dataset.DeletedAt is not null)
        {
            return Result.Ok(); // Idempotent
        }

        dataset.DeletedAt = DateTimeOffset.UtcNow;
        await unitOfWork.SaveChangesAsync(cancellationToken);

        // Remove the blob (idempotent).
        await fileStore.DeleteAsync(command.WorkspaceId, command.DatasetId, cancellationToken);

        return Result.Ok();
    }
}
