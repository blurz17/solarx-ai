namespace SolarX.Application.Datasets;

/// <summary>
/// Command to reprocess a dataset with a (possibly different) algorithm.
/// </summary>
public sealed record ReprocessDatasetCommand(
    Guid DatasetId,
    Guid UserId,
    Guid WorkspaceId,
    string? Algorithm);

/// <summary>
/// Result of a successful reprocess request.
/// </summary>
public sealed record DatasetReprocessResult(
    string DatasetId,
    string Status);
