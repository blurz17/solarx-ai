namespace SolarX.Api.Contracts;

public sealed record DatasetUploadResponse(
    string DatasetId,
    string Status);

public sealed record DatasetSummaryResponse(
    string Id,
    string OriginalFilename,
    string Status,
    string CreatedAt,
    string? ProcessedAt);

public sealed record DatasetCheckResponse(
    string Code,
    string Severity,
    string Message,
    string? FixHint,
    int AffectedRows,
    object? SampleRows);

public sealed record DatasetDetailResponse(
    string Id,
    string Status,
    double Progress,
    string OriginalFilename,
    long ByteSize,
    string CreatedAt,
    DatasetCountsResponse Counts,
    IReadOnlyList<DatasetCheckResponse> Checks,
    string? ErrorMessage);

public sealed record DatasetPreviewResponse(
    IReadOnlyList<string> Columns,
    IReadOnlyList<IReadOnlyList<object?>> Rows);

public sealed record DatasetProcessResponse(
    string DatasetId,
    string Status);

public sealed record DatasetCountsResponse(
    int RowsTotal,
    int RowsAccepted,
    int RowsRejected);

public sealed record DatasetListResponse(
    IReadOnlyList<DatasetSummaryResponse> Items,
    int TotalCount);

public sealed record ReprocessDatasetRequest(
    string? Algorithm);
