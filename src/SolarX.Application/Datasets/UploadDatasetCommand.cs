namespace SolarX.Application.Datasets;

/// <summary>
/// Command to upload a new dataset. The workspace is resolved from the
/// authenticated user's membership; the handler does not accept a workspace id
/// from the caller.
/// </summary>
public sealed record UploadDatasetCommand(
    Stream Content,
    string FileName,
    long ByteSize,
    Guid? PlantId,
    string? Algorithm,
    Guid WorkspaceId,
    Guid UserId);

/// <summary>
/// Result of a successful dataset upload.
/// </summary>
public sealed record DatasetUploadResult(
    string DatasetId,
    string Status);
