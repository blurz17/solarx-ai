namespace SolarX.Application.Datasets;

/// <summary>
/// Command to start processing a validated dataset: persist readings, run the
/// fleet audit, and store predictions.
/// </summary>
public sealed record ProcessDatasetCommand(
    Guid DatasetId,
    Guid UserId,
    Guid WorkspaceId);

/// <summary>
/// Result of a successful process request.
/// </summary>
public sealed record DatasetProcessResult(
    string DatasetId,
    string Status);
