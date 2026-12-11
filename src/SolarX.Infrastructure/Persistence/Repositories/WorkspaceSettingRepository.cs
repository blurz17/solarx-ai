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

    public async Task AddOrUpdateAsync(
        WorkspaceSetting setting,
        CancellationToken cancellationToken = default)
    {
        var existing = await dbContext.WorkspaceSettings
            .SingleOrDefaultAsync(
                s => s.WorkspaceId == setting.WorkspaceId && s.SettingKey == setting.SettingKey,
                cancellationToken);
        if (existing is not null)
        {
            existing.SettingValue = setting.SettingValue;
            existing.UpdatedAt = setting.UpdatedAt;
        }
        else
        {
            await dbContext.WorkspaceSettings.AddAsync(setting, cancellationToken);
        }
    }
}
