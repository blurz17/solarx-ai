using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Auth;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class GetCurrentUserHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 13, 0, 0, TimeSpan.Zero);
    private static readonly Guid WorkspaceId = Guid.NewGuid();

    private readonly IUserRepository _users = Substitute.For<IUserRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();

    private readonly User _user;

    public GetCurrentUserHandlerTests()
    {
        _user = new User
        {
            Id = Guid.NewGuid(),
            EmailNormalized = "alex@solarclean.demo",
            EmailDisplay = "Alex@SolarClean.Demo",
            DisplayName = "Alex",
            PasswordHash = "hash",
            CreatedAt = Now,
            IsActive = true,
        };

        _users.FindByIdAsync(_user.Id, Arg.Any<CancellationToken>()).Returns(_user);
        _workspaces.FindFirstMembershipAsync(_user.Id, Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember
            {
                WorkspaceId = WorkspaceId,
                UserId = _user.Id,
                Role = WorkspaceRole.Owner,
                JoinedAt = Now,
            });
    }

    [Fact]
    public async Task Handle_ReturnsUserAndMembership()
    {
        var result = await Handler().HandleAsync(_user.Id);

        result.IsSuccess.Should().BeTrue();
        result.Value.UserId.Should().Be(_user.Id);
        result.Value.Email.Should().Be("Alex@SolarClean.Demo");
        result.Value.DisplayName.Should().Be("Alex");
        result.Value.WorkspaceId.Should().Be(WorkspaceId);
        result.Value.Roles.Should().Equal("owner");
    }

    [Fact]
    public async Task Handle_UnknownUser_ReturnsUnauthorized()
    {
        _users.FindByIdAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((User?)null);

        var result = await Handler().HandleAsync(Guid.NewGuid());

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("unauthorized");
    }

    [Fact]
    public async Task Handle_InactiveUser_ReturnsUnauthorized()
    {
        _user.IsActive = false;

        var result = await Handler().HandleAsync(_user.Id);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("unauthorized");
    }

    [Fact]
    public async Task Handle_MissingMembership_ReturnsUnauthorized()
    {
        _workspaces.FindFirstMembershipAsync(_user.Id, Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);

        var result = await Handler().HandleAsync(_user.Id);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("unauthorized");
    }

    private GetCurrentUserHandler Handler() => new(_users, _workspaces);
}
