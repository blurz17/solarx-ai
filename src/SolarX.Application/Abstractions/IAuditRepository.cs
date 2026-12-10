using SolarX.Domain.Audit;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Audit aggregate root repository. Manages audits and their per-inverter
/// results and daily trends through navigation.
/// </summary>
public interface IAuditRepository
{
    Task<Audit?> FindByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Audit>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default);

    Task AddAsync(Audit audit, CancellationToken cancellationToken = default);
}
