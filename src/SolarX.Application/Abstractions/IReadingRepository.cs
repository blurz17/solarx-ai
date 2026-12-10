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
}
