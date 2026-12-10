using FluentAssertions;
using SolarX.Domain.Identity;

namespace SolarX.Domain.Tests;

public sealed class UserLockoutTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Lockout_TriggersOnTheFifthFailureForFifteenMinutes()
    {
        var user = NewUser();

        for (var attempt = 0; attempt < User.MaxFailedLoginAttempts - 1; attempt++)
        {
            user.RegisterFailedLogin(Now);
            user.IsLockedOut(Now).Should().BeFalse();
        }

        user.RegisterFailedLogin(Now);

        user.IsLockedOut(Now).Should().BeTrue();
        user.IsLockedOut(Now.AddMinutes(14)).Should().BeTrue();
        user.IsLockedOut(Now.AddMinutes(15)).Should().BeFalse();
        user.LockedUntil.Should().Be(Now.AddMinutes(15));
        user.FailedLoginCount.Should().Be(0);
    }

    [Fact]
    public void SuccessfulLogin_ClearsFailuresAndRecordsTheTime()
    {
        var user = NewUser();
        user.RegisterFailedLogin(Now);

        user.RegisterSuccessfulLogin(Now.AddMinutes(1));

        user.FailedLoginCount.Should().Be(0);
        user.LockedUntil.Should().BeNull();
        user.LastLoginAt.Should().Be(Now.AddMinutes(1));
    }

    private static User NewUser() => new()
    {
        Id = Guid.NewGuid(),
        EmailNormalized = "alex@solarclean.demo",
        EmailDisplay = "alex@solarclean.demo",
        PasswordHash = "hash",
        DisplayName = "Alex",
        CreatedAt = Now,
        IsActive = true,
    };
}
