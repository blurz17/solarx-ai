namespace SolarX.Application.Abstractions;

/// <summary>
/// Abstracts blob storage for dataset uploads. The local implementation writes
/// <c>data/uploads/{workspaceId}/{datasetId}.csv</c> and computes a SHA-256
/// checksum at write time. Swap for S3-compatible storage later without
/// touching Application.
/// </summary>
public interface IFileStore
{
    /// <summary>
    /// Stores a dataset file and returns the blob path and its SHA-256 checksum.
    /// </summary>
    Task<(string BlobPath, string ChecksumSha256)> StoreAsync(
        Guid workspaceId,
        Guid datasetId,
        Stream content,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns true if a blob exists for the given dataset.
    /// </summary>
    Task<bool> ExistsAsync(
        Guid workspaceId,
        Guid datasetId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Deletes the blob for the given dataset. Idempotent.
    /// </summary>
    Task DeleteAsync(
        Guid workspaceId,
        Guid datasetId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Opens a read stream for the dataset blob, or null if it does not exist.
    /// </summary>
    Task<Stream?> OpenReadAsync(
        Guid workspaceId,
        Guid datasetId,
        CancellationToken cancellationToken = default);
}
