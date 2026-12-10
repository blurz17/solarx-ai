using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class WorkspaceSettingRepository(SolarXDbContext dbContext) : IWorkspaceSettingRepository
{
    public Task<WorkspaceSetting?> FindByWorkspaceAndKeyAsync(
        Guid workspaceId,
        string settingKey,
        CancellationToken cancellationToken = default) =>
        dbContext.WorkspaceSettings
            .SingleOrDefaultAsync(
                setting => setting.WorkspaceId == workspaceId && setting.SettingKey == settingKey,
                cancellationToken);

    public Task AddOrUpdateAsync(WorkspaceSetting setting, CancellationToken cancellationToken = default)
    {
        dbContext.WorkspaceSettings.Add(setting);
        return Task.CompletedTask;
    }
}
