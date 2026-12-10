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
}
