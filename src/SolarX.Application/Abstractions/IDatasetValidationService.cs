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
}
