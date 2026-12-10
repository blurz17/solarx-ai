using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Auth;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class LogoutHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);
    private const string PresentedToken = "refresh-token";

    private readonly IRefreshTokenRepository _refreshTokens = Substitute.For<IRefreshTokenRepository>();
    private readonly IClock _clock = Substitute.For<IClock>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();

    private readonly RefreshToken _token;

    public LogoutHandlerTests()
    {
        _token = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = Guid.NewGuid(),
            TokenHash = RefreshTokenGenerator.Hash(PresentedToken),
            IssuedAt = Now.AddDays(-1),
            ExpiresAt = Now.AddDays(29),
        };

        _clock.UtcNow.Returns(Now);
        _refreshTokens
            .FindByTokenHashAsync(RefreshTokenGenerator.Hash(PresentedToken), Arg.Any<CancellationToken>())
            .Returns(_token);
        _refreshTokens
            .ListActiveByUserAsync(_token.UserId, Now, Arg.Any<CancellationToken>())
            .Returns([_token]);
        _unitOfWork.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(1);
    }

    [Fact]
    public async Task Handle_RevokesThePresentedSession()
    {
        await Handler().HandleAsync(new LogoutCommand(PresentedToken, All: false));

        _token.RevokedAt.Should().Be(Now);
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_All_RevokesEveryActiveSessionOfTheOwner()
    {
        var other = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = _token.UserId,
            TokenHash = RefreshTokenGenerator.Hash("other"),
            IssuedAt = Now,
            ExpiresAt = Now.AddDays(30),
        };
        _refreshTokens
            .ListActiveByUserAsync(_token.UserId, Now, Arg.Any<CancellationToken>())
            .Returns([_token, other]);

        await Handler().HandleAsync(new LogoutCommand(PresentedToken, All: true));

        _token.RevokedAt.Should().Be(Now);
        other.RevokedAt.Should().Be(Now);
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_UnknownToken_IsANoOp()
    {
        _refreshTokens
            .FindByTokenHashAsync(RefreshTokenGenerator.Hash("unknown"), Arg.Any<CancellationToken>())
            .Returns((RefreshToken?)null);

        await Handler().HandleAsync(new LogoutCommand("unknown", All: false));

        await _unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_EmptyToken_IsANoOp()
    {
        await Handler().HandleAsync(new LogoutCommand("   ", All: true));

        await _unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_AlreadyRevokedToken_DoesNotWriteAgain()
    {
        _token.RevokedAt = Now.AddMinutes(-1);

        await Handler().HandleAsync(new LogoutCommand(PresentedToken, All: false));

        await _unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    private LogoutHandler Handler() => new(_refreshTokens, _clock, _unitOfWork);
}
