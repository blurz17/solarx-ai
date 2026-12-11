namespace SolarX.Application.Abstractions;

/// <summary>
/// Result of a single dataset validation check.
/// </summary>
public sealed record DatasetCheckResult(
    string Code,
    string Severity,
    string Message,
    string? FixHint,
    int AffectedRows,
    IReadOnlyList<object?> SampleRows);

/// <summary>
/// Outcome of validating a dataset file.
/// </summary>
public sealed record DatasetValidationResult(
    bool HasErrors,
    int RowCount,
    int RowsAccepted,
    int RowsRejected,
    IReadOnlyList<DatasetCheckResult> Checks);

/// <summary>
/// A preview of the first rows of a dataset CSV.
/// </summary>
public sealed record DatasetPreview(
    IReadOnlyList<string> Columns,
    IReadOnlyList<IReadOnlyList<object?>> Rows);

/// <summary>
/// Validates an uploaded dataset file against the check engine rules defined
/// in docs/04-phase-3-dataset-pipeline.md. Structural checks run first;
/// row-level checks run only if the file is structurally readable.
/// </summary>
public interface IDatasetValidationService
{
    Task<DatasetValidationResult> ValidateAsync(
        Stream csvStream,
        string? algorithm,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns the header columns and the first <paramref name="maxRows"/> data rows
    /// of a dataset CSV for preview purposes.
    /// </summary>
    Task<DatasetPreview> PreviewAsync(
        Stream csvStream,
        int maxRows,
        CancellationToken cancellationToken = default);
}
