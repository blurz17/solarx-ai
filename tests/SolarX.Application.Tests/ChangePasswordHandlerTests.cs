using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Auth;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class ChangePasswordHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 14, 0, 0, TimeSpan.Zero);
    private static readonly Guid UserId = Guid.NewGuid();

    private readonly IUserRepository _users = Substitute.For<IUserRepository>();
    private readonly IRefreshTokenRepository _refreshTokens = Substitute.For<IRefreshTokenRepository>();
    private readonly IPasswordHasher _passwordHasher = Substitute.For<IPasswordHasher>();
    private readonly IClock _clock = Substitute.For<IClock>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();

    private readonly User _user;

    public ChangePasswordHandlerTests()
    {
        _user = new User
        {
            Id = UserId,
            EmailNormalized = "alex@solarclean.demo",
            EmailDisplay = "alex@solarclean.demo",
            DisplayName = "Alex",
            PasswordHash = "hash",
            CreatedAt = Now,
            IsActive = true,
        };

        _clock.UtcNow.Returns(Now);
        _users.FindByIdAsync(UserId, Arg.Any<CancellationToken>()).Returns(_user);
        _passwordHasher.Verify(_user, "current-password").Returns(true);
        _refreshTokens
            .ListActiveByUserAsync(UserId, Now, Arg.Any<CancellationToken>())
            .Returns([]);
        _unitOfWork.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(1);
    }

    [Fact]
    public async Task Handle_EmptyBody_IsANop()
    {
        var result = await Handler().HandleAsync(
            new ChangePasswordCommand(UserId, null, null, null));

        result.IsSuccess.Should().BeTrue();
        _passwordHasher.DidNotReceive().Verify(Arg.Any<User>(), Arg.Any<string>());
        await _unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_AllWhitespaceBody_IsANop()
    {
        var result = await Handler().HandleAsync(
            new ChangePasswordCommand(UserId, "   ", "   ", "   "));

        result.IsSuccess.Should().BeTrue();
        await _unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_WrongCurrentPassword_ReturnsInvalidCurrentPassword()
    {
        _passwordHasher.Verify(_user, "wrong").Returns(false);

        var result = await Handler().HandleAsync(
            new ChangePasswordCommand(UserId, "wrong", "NewSolarX-2026", "NewSolarX-2026"));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("invalid_current_password");
        _passwordHasher.DidNotReceive().Hash(Arg.Any<User>(), Arg.Any<string>());
        await _refreshTokens.DidNotReceive()
            .ListActiveByUserAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_ShortNewPassword_ReturnsValidationFailed()
    {
        var result = await Handler().HandleAsync(
            new ChangePasswordCommand(UserId, "current-password", "short", "short"));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("validation_failed");
        _passwordHasher.DidNotReceive().Hash(Arg.Any<User>(), Arg.Any<string>());
    }

    [Fact]
    public async Task Handle_PasswordMismatch_ReturnsValidationFailed()
    {
        var result = await Handler().HandleAsync(
            new ChangePasswordCommand(UserId, "current-password", "NewSolarX-2026", "Different-2026"));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("validation_failed");
        _passwordHasher.DidNotReceive().Hash(Arg.Any<User>(), Arg.Any<string>());
    }

    [Fact]
    public async Task Handle_ValidChange_ReplacesPasswordAndRevokesSessions()
    {
        var oldToken = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            TokenHash = "old-hash",
            IssuedAt = Now.AddDays(-1),
            ExpiresAt = Now.AddDays(29),
        };
        _refreshTokens
            .ListActiveByUserAsync(UserId, Now, Arg.Any<CancellationToken>())
            .Returns([oldToken]);

        var result = await Handler().HandleAsync(
            new ChangePasswordCommand(UserId, "current-password", "NewSolarX-2026!", "NewSolarX-2026!"));

        result.IsSuccess.Should().BeTrue();
        _user.PasswordHash.Should().NotBe("hash");
        _user.FailedLoginCount.Should().Be(0);
        _user.LockedUntil.Should().BeNull();

        oldToken.RevokedAt.Should().Be(Now);
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_UnknownUser_ReturnsUnauthorized()
    {
        _users.FindByIdAsync(UserId, Arg.Any<CancellationToken>()).Returns((User?)null);

        var result = await Handler().HandleAsync(
            new ChangePasswordCommand(UserId, "current-password", "NewSolarX-2026!", "NewSolarX-2026!"));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("unauthorized");
    }

    private ChangePasswordHandler Handler() =>
        new(_users, _refreshTokens, _passwordHasher, _clock, _unitOfWork);
}
