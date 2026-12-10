using SolarX.Domain.Plants;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Plant aggregate root repository. Manages plants and their related
/// inverters/panels through navigation, not through separate repository calls.
/// </summary>
public interface IPlantRepository
{
    Task<Plant?> FindByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<Plant?> FindByWorkspaceAndSlugAsync(
        Guid workspaceId,
        string slug,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Plant>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default);

    Task AddAsync(Plant plant, CancellationToken cancellationToken = default);
}
