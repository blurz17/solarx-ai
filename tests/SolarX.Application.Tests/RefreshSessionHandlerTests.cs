using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Auth;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class RefreshSessionHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 11, 0, 0, TimeSpan.Zero);
    private static readonly Guid WorkspaceId = Guid.NewGuid();
    private const string OldToken = "old-refresh-token";

    private readonly IUserRepository _users = Substitute.For<IUserRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly IRefreshTokenRepository _refreshTokens = Substitute.For<IRefreshTokenRepository>();
    private readonly IAccessTokenIssuer _accessTokenIssuer = Substitute.For<IAccessTokenIssuer>();
    private readonly IClock _clock = Substitute.For<IClock>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();

    private readonly User _user;
    private readonly RefreshToken _stored;
    private RefreshToken? _added;

    public RefreshSessionHandlerTests()
    {
        _user = new User
        {
            Id = Guid.NewGuid(),
            EmailNormalized = "alex@solarclean.demo",
            EmailDisplay = "alex@solarclean.demo",
            DisplayName = "Alex",
            PasswordHash = "hash",
            CreatedAt = Now.AddDays(-10),
            IsActive = true,
        };

        _stored = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = _user.Id,
            TokenHash = RefreshTokenGenerator.Hash(OldToken),
            IssuedAt = Now.AddDays(-1),
            ExpiresAt = Now.AddDays(29),
            DeviceLabel = "Firefox on Windows",
            Ip = "203.0.113.7",
        };

        _clock.UtcNow.Returns(Now);
        _refreshTokens
            .FindByTokenHashAsync(RefreshTokenGenerator.Hash(OldToken), Arg.Any<CancellationToken>())
            .Returns(_stored);
        _users.FindByIdAsync(_user.Id, Arg.Any<CancellationToken>()).Returns(_user);
        _workspaces.FindFirstMembershipAsync(_user.Id, Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember
            {
                WorkspaceId = WorkspaceId,
                UserId = _user.Id,
                Role = WorkspaceRole.Owner,
                JoinedAt = Now,
            });
        _accessTokenIssuer.Issue(_user, Arg.Any<Guid>(), WorkspaceId, "owner")
            .Returns(new AccessToken("fresh-access-token", 900));
        _refreshTokens
            .AddAsync(Arg.Do<RefreshToken>(token => _added = token), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);
        _unitOfWork.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(1);
    }

    [Fact]
    public async Task Handle_ValidToken_RotatesAndReturnsANewSession()
    {
        var result = await Handler().HandleAsync(new RefreshSessionCommand(OldToken));

        result.IsSuccess.Should().BeTrue();
        result.Value.AccessToken.Should().Be("fresh-access-token");
        result.Value.ExpiresIn.Should().Be(900);
        result.Value.User.WorkspaceId.Should().Be(WorkspaceId);
        result.Value.User.Roles.Should().Equal("owner");

        _added.Should().NotBeNull();
        result.Value.RefreshToken.Should().NotBe(OldToken);
        RefreshTokenGenerator.Hash(result.Value.RefreshToken).Should().Be(_added!.TokenHash);
        _added.UserId.Should().Be(_user.Id);
        _added.IssuedAt.Should().Be(Now);
        _added.ExpiresAt.Should().Be(Now.AddDays(30));
        _added.DeviceLabel.Should().Be("Firefox on Windows");
        _added.Ip.Should().Be("203.0.113.7");

        _stored.RevokedAt.Should().Be(Now);
        _stored.ReplacedById.Should().Be(_added.Id);

        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_KeepsTheShorterSessionLifetime()
    {
        _stored.IssuedAt = Now.AddHours(-2);
        _stored.ExpiresAt = Now.AddHours(22);

        var result = await Handler().HandleAsync(new RefreshSessionCommand(OldToken));

        result.IsSuccess.Should().BeTrue();
        _added!.ExpiresAt.Should().Be(Now.AddDays(1));
    }

    [Fact]
    public async Task Handle_UnknownToken_ReturnsTokenExpired()
    {
        var result = await Handler().HandleAsync(new RefreshSessionCommand("nope"));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("token_expired");
        await _refreshTokens.DidNotReceive()
            .AddAsync(Arg.Any<RefreshToken>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_RevokedToken_ReturnsTokenExpired()
    {
        _stored.RevokedAt = Now.AddMinutes(-5);

        var result = await Handler().HandleAsync(new RefreshSessionCommand(OldToken));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("token_expired");
    }

    [Fact]
    public async Task Handle_ExpiredToken_ReturnsTokenExpired()
    {
        _stored.ExpiresAt = Now;

        var result = await Handler().HandleAsync(new RefreshSessionCommand(OldToken));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("token_expired");
    }

    [Fact]
    public async Task Handle_InactiveUser_ReturnsTokenExpired()
    {
        _user.IsActive = false;

        var result = await Handler().HandleAsync(new RefreshSessionCommand(OldToken));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("token_expired");
    }

    [Fact]
    public async Task Handle_MissingMembership_ReturnsTokenExpired()
    {
        _workspaces.FindFirstMembershipAsync(_user.Id, Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);

        var result = await Handler().HandleAsync(new RefreshSessionCommand(OldToken));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("token_expired");
    }

    private RefreshSessionHandler Handler() =>
        new(_users, _workspaces, _refreshTokens, _accessTokenIssuer, _clock, _unitOfWork);
}
