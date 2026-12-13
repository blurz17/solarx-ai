using SolarX.Application.Analytics;
using SolarX.Domain.Readings;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Reading repository. Readings are append-only time-series rows; there is no
/// update or delete path.
/// </summary>
public interface IReadingRepository
{
    Task AddRangeAsync(
        IReadOnlyList<Reading> readings,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Reading>> FindByPlantAndTimeRangeAsync(
        Guid plantId,
        DateTimeOffset from,
        DateTimeOffset to,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns the raw values of one weather feature for all readings in a
    /// workspace and date range, optionally scoped to a plant. Used by the
    /// distribution histogram (P4-05).
    /// </summary>
    Task<IReadOnlyList<double>> FindFeatureValuesAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        string feature,
        string? plantId = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns the inclusive date range covered by readings from processed,
    /// non-deleted datasets in a workspace.
    /// </summary>
    Task<(DateOnly? From, DateOnly? To)> FindProcessedDatasetDateRangeAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Readings for a workspace and date range, optionally scoped to a plant.
    /// Used by the correlation endpoint (P4-07) which needs paired values.
    /// </summary>
    Task<IReadOnlyList<Reading>> FindByWorkspaceAndTimeRangeAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        string? plantId = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// All readings persisted for a dataset during processing, scoped by
    /// <see cref="Reading.DatasetId"/>. Used to compute a per-dataset audit.
    /// </summary>
    Task<IReadOnlyList<Reading>> FindByDatasetAsync(
        Guid datasetId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Box-plot quartiles (min, q1, median, q3, max) plus outlier values for one
    /// or more features. Quartiles are computed in PostgreSQL with
    /// <c>percentile_cont</c>. Used by the quartiles endpoint (P4-06).
    /// </summary>
    Task<IReadOnlyList<QuartileDto>> FindQuartilesAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        IReadOnlyList<string> features,
        string? plantId = null,
        CancellationToken cancellationToken = default);
}
