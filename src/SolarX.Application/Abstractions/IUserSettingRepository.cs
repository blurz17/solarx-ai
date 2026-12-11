using SolarX.Domain.Identity;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Per-user settings repository.
/// </summary>
public interface IUserSettingRepository
{
    Task<UserSetting?> FindByUserAndKeyAsync(
        Guid userId,
        string settingKey,
        CancellationToken cancellationToken = default);

    Task AddOrUpdateAsync(UserSetting setting, CancellationToken cancellationToken = default);
}
