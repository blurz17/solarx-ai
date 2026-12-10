using SolarX.Domain.Plants;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Inverter repository. Inverters are queried within the context of a plant.
/// </summary>
public interface IInverterRepository
{
    Task<IReadOnlyList<Inverter>> FindByPlantAsync(
        Guid plantId,
        CancellationToken cancellationToken = default);

    Task<int> GetPanelCountAsync(
        Guid inverterId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Panel>> FindPanelsByInverterAsync(
        Guid inverterId,
        CancellationToken cancellationToken = default);

    Task AddAsync(Inverter inverter, CancellationToken cancellationToken = default);
}
