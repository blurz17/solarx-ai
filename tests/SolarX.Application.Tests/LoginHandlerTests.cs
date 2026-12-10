using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Auth;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class LoginHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 10, 0, 0, TimeSpan.Zero);
    private static readonly Guid WorkspaceId = Guid.NewGuid();

    private readonly IUserRepository _users = Substitute.For<IUserRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly IRefreshTokenRepository _refreshTokens = Substitute.For<IRefreshTokenRepository>();
    private readonly IPasswordHasher _passwordHasher = Substitute.For<IPasswordHasher>();
    private readonly IAccessTokenIssuer _accessTokenIssuer = Substitute.For<IAccessTokenIssuer>();
    private readonly IClock _clock = Substitute.For<IClock>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();

    private readonly User _user;
    private RefreshToken? _createdRefreshToken;

    public LoginHandlerTests()
    {
        _user = new User
        {
            Id = Guid.NewGuid(),
            EmailNormalized = "alex@solarclean.demo",
            EmailDisplay = "Alex@SolarClean.Demo",
            DisplayName = "Alex",
            PasswordHash = "hash",
            CreatedAt = Now.AddDays(-1),
            IsActive = true,
        };

        _clock.UtcNow.Returns(Now);
        _users.FindByNormalizedEmailAsync("alex@solarclean.demo", Arg.Any<CancellationToken>())
            .Returns(_user);
        _workspaces.FindFirstMembershipAsync(_user.Id, Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember
            {
                WorkspaceId = WorkspaceId,
                UserId = _user.Id,
                Role = WorkspaceRole.Owner,
                JoinedAt = Now,
            });
        _passwordHasher.Verify(_user, "SolarX-Demo-2026").Returns(true);
        _accessTokenIssuer.Issue(_user, Arg.Any<Guid>(), WorkspaceId, "owner")
            .Returns(new AccessToken("access-token", 900));
        _refreshTokens
            .AddAsync(Arg.Do<RefreshToken>(token => _createdRefreshToken = token), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);
        _unitOfWork.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(1);
    }

    [Fact]
    public async Task Handle_WithCorrectPassword_ReturnsASessionAndResetsFailures()
    {
        var result = await Handler().HandleAsync(
            new LoginCommand(" Alex@SolarClean.Demo ", "SolarX-Demo-2026", RememberMe: false));

        result.IsSuccess.Should().BeTrue();
        result.Value.AccessToken.Should().Be("access-token");
        result.Value.ExpiresIn.Should().Be(900);
        result.Value.RefreshToken.Should().NotBeNullOrWhiteSpace();
        RefreshTokenGenerator.Hash(result.Value.RefreshToken).Should().Be(_createdRefreshToken!.TokenHash);

        result.Value.User.UserId.Should().Be(_user.Id);
        result.Value.User.Email.Should().Be("Alex@SolarClean.Demo");
        result.Value.User.WorkspaceId.Should().Be(WorkspaceId);
        result.Value.User.Roles.Should().Equal("owner");

        _user.LastLoginAt.Should().Be(Now);
        _user.FailedLoginCount.Should().Be(0);
        _createdRefreshToken!.TokenHash.Should().MatchRegex("^[0-9a-f]{64}$");
        _createdRefreshToken.IssuedAt.Should().Be(Now);
        _createdRefreshToken.ExpiresAt.Should().Be(Now.AddDays(1));
        _accessTokenIssuer.Received(1).Issue(_user, _createdRefreshToken.Id, WorkspaceId, "owner");
    }

    [Fact]
    public async Task Handle_RememberMe_ExtendsTheRefreshTokenToThirtyDays()
    {
        await Handler().HandleAsync(
            new LoginCommand("alex@solarclean.demo", "SolarX-Demo-2026", RememberMe: true));

        _createdRefreshToken!.ExpiresAt.Should().Be(Now.AddDays(30));
    }

    [Fact]
    public async Task Handle_WrongPassword_IncrementsFailuresAndReturnsInvalidCredentials()
    {
        _passwordHasher.Verify(_user, "wrong").Returns(false);

        var result = await Handler().HandleAsync(
            new LoginCommand("alex@solarclean.demo", "wrong", RememberMe: false));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("invalid_credentials");
        _user.FailedLoginCount.Should().Be(1);
        _user.LastLoginAt.Should().BeNull();
        await _refreshTokens.DidNotReceive()
            .AddAsync(Arg.Any<RefreshToken>(), Arg.Any<CancellationToken>());
        _accessTokenIssuer.DidNotReceive()
            .Issue(Arg.Any<User>(), Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<string>());
        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_FifthFailure_LocksTheAccount()
    {
        _passwordHasher.Verify(_user, "wrong").Returns(false);
        _user.FailedLoginCount = User.MaxFailedLoginAttempts - 1;

        var result = await Handler().HandleAsync(
            new LoginCommand("alex@solarclean.demo", "wrong", RememberMe: false));

        result.IsSuccess.Should().BeFalse();
        _user.IsLockedOut(Now).Should().BeTrue();
        _user.LockedUntil.Should().Be(Now.AddMinutes(15));
    }

    [Fact]
    public async Task Handle_LockedAccount_RejectsEvenACorrectPassword()
    {
        _user.LockedUntil = Now.AddMinutes(5);

        var result = await Handler().HandleAsync(
            new LoginCommand("alex@solarclean.demo", "SolarX-Demo-2026", RememberMe: false));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("invalid_credentials");
        _passwordHasher.DidNotReceive().Verify(Arg.Any<User>(), Arg.Any<string>());
    }

    [Fact]
    public async Task Handle_UnknownEmail_ReturnsInvalidCredentials()
    {
        _users.FindByNormalizedEmailAsync("nobody@solarclean.demo", Arg.Any<CancellationToken>())
            .Returns((User?)null);

        var result = await Handler().HandleAsync(
            new LoginCommand("nobody@solarclean.demo", "SolarX-Demo-2026", RememberMe: false));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("invalid_credentials");
    }

    [Fact]
    public async Task Handle_InactiveAccount_ReturnsInvalidCredentials()
    {
        _user.IsActive = false;

        var result = await Handler().HandleAsync(
            new LoginCommand("alex@solarclean.demo", "SolarX-Demo-2026", RememberMe: false));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("invalid_credentials");
    }

    private LoginHandler Handler() =>
        new(_users, _workspaces, _refreshTokens, _passwordHasher, _accessTokenIssuer, _clock, _unitOfWork);
}
