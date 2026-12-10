namespace SolarX.Domain.Datasets;

/// <summary>
/// A dataset upload record. The blob lives on disk (or S3 later) behind
/// <see cref="SolarX.Application.Abstractions.IFileStore"/>; this row is the
/// source of truth for status and validation results.
/// </summary>
public sealed class Dataset
{
    public Guid Id { get; set; }

    public Guid WorkspaceId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string? Algorithm { get; set; }

    public string Status { get; set; } = "queued";

    public string Checksum { get; set; } = string.Empty;

    public string BlobPath { get; set; } = string.Empty;

    public int RowCount { get; set; }

    public int RowsAccepted { get; set; }

    public int RowsRejected { get; set; }

    public long ByteSize { get; set; }

    public double Progress { get; set; }

    public string? ErrorMessage { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public Guid CreatedByUserId { get; set; }

    public DateTimeOffset? ProcessedAt { get; set; }

    public DateTimeOffset? DeletedAt { get; set; }
}
