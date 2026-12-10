using SolarX.Domain.Predictions;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Prediction repository. Predictions are append-only history rows.
/// </summary>
public interface IPredictionRepository
{
    Task AddAsync(Prediction prediction, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Prediction>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default);
}
