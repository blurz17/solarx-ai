using FluentAssertions;
using SolarX.Domain.Identity;

namespace SolarX.Domain.Tests;

public sealed class RefreshTokenTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 9, 0, 0, TimeSpan.Zero);

    [Fact]
    public void IsActive_TrueBeforeExpiryWithoutRevocation()
    {
        var token = new RefreshToken { ExpiresAt = Now.AddDays(1) };

        token.IsActive(Now).Should().BeTrue();
    }

    [Fact]
    public void IsActive_FalseAtExactExpiry()
    {
        var token = new RefreshToken { ExpiresAt = Now };

        token.IsActive(Now).Should().BeFalse();
    }

    [Fact]
    public void IsActive_FalseWhenRevoked()
    {
        var token = new RefreshToken
        {
            ExpiresAt = Now.AddDays(1),
            RevokedAt = Now.AddMinutes(-1),
        };

        token.IsActive(Now).Should().BeFalse();
    }
}
