using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class UserSettingRepository(SolarXDbContext dbContext) : IUserSettingRepository
{
    public Task<UserSetting?> FindByUserAndKeyAsync(
        Guid userId,
        string settingKey,
        CancellationToken cancellationToken = default) =>
        dbContext.UserSettings
            .SingleOrDefaultAsync(setting => setting.UserId == userId && setting.SettingKey == settingKey, cancellationToken);

    public async Task AddOrUpdateAsync(
        UserSetting setting,
        CancellationToken cancellationToken = default)
    {
        var existing = await dbContext.UserSettings
            .SingleOrDefaultAsync(
                s => s.UserId == setting.UserId && s.SettingKey == setting.SettingKey,
                cancellationToken);
        if (existing is not null)
        {
            existing.SettingValue = setting.SettingValue;
            existing.UpdatedAt = setting.UpdatedAt;
        }
        else
        {
            await dbContext.UserSettings.AddAsync(setting, cancellationToken);
        }
    }
}
