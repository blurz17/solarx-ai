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

    public Task AddOrUpdateAsync(UserSetting setting, CancellationToken cancellationToken = default)
    {
        dbContext.UserSettings.Add(setting);
        return Task.CompletedTask;
    }
}
