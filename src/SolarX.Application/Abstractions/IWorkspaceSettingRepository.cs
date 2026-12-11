using SolarX.Domain.Identity;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Per-workspace settings repository.
/// </summary>
public interface IWorkspaceSettingRepository
{
    Task<WorkspaceSetting?> FindByWorkspaceAndKeyAsync(
        Guid workspaceId,
        string settingKey,
        CancellationToken cancellationToken = default);

    Task AddOrUpdateAsync(WorkspaceSetting setting, CancellationToken cancellationToken = default);
}
