using FluentAssertions;
using Microsoft.Extensions.Logging;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using SolarX.Application.Abstractions;
using SolarX.Application.Auth;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class RegisterHandlerTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 9, 0, 0, TimeSpan.Zero);

    private readonly IUserRepository _users = Substitute.For<IUserRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly IDemoSeeder _demoSeeder = Substitute.For<IDemoSeeder>();
    private readonly IPasswordHasher _passwordHasher = Substitute.For<IPasswordHasher>();
    private readonly IClock _clock = Substitute.For<IClock>();
    private readonly IUnitOfWork _unitOfWork = Substitute.For<IUnitOfWork>();
    private readonly ILogger<RegisterHandler> _logger = Substitute.For<ILogger<RegisterHandler>>();

    private User? _createdUser;
    private Workspace? _createdWorkspace;
    private WorkspaceMember? _createdMember;

    public RegisterHandlerTests()
    {
        _clock.UtcNow.Returns(Now);
        _passwordHasher.Hash(Arg.Any<User>(), Arg.Any<string>()).Returns("hashed");
        _users.ExistsByNormalizedEmailAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(false);

        _users.AddAsync(Arg.Do<User>(user => _createdUser = user), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);
        _workspaces.AddAsync(
                Arg.Do<Workspace>(workspace => _createdWorkspace = workspace),
                Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);
        _workspaces.AddMemberAsync(
                Arg.Do<WorkspaceMember>(member => _createdMember = member),
                Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);
    }

    [Fact]
    public async Task Handle_CreatesUserWorkspaceAndOwnerMembership()
    {
        var result = await Handler().HandleAsync(
            new RegisterCommand(" Alex@SolarClean.Demo ", "SolarX-Demo-2026", " Alex "));

        result.IsSuccess.Should().BeTrue();
        result.Value.UserId.Should().Be(_createdUser!.Id);
        result.Value.Email.Should().Be("Alex@SolarClean.Demo");
        result.Value.DisplayName.Should().Be("Alex");
        result.Value.WorkspaceId.Should().Be(_createdWorkspace!.Id);
        result.Value.Roles.Should().Equal("owner");

        _createdUser.EmailNormalized.Should().Be("alex@solarclean.demo");
        _createdUser.EmailDisplay.Should().Be("Alex@SolarClean.Demo");
        _createdUser.PasswordHash.Should().Be("hashed");
        _createdUser.DisplayName.Should().Be("Alex");
        _createdUser.CreatedAt.Should().Be(Now);
        _createdUser.IsActive.Should().BeTrue();

        _createdWorkspace.Name.Should().Be("Alex's farm");
        _createdWorkspace.IsDemo.Should().BeTrue();
        _createdWorkspace.Plan.Should().Be("demo");
        _createdWorkspace.CreatedAt.Should().Be(Now);
        _createdWorkspace.CreatedByUserId.Should().Be(_createdUser.Id);
        _createdWorkspace.Slug.Should().StartWith("alex-");

        _createdMember.WorkspaceId.Should().Be(_createdWorkspace.Id);
        _createdMember.UserId.Should().Be(_createdUser.Id);
        _createdMember.Role.Should().Be(WorkspaceRole.Owner);
        _createdMember.JoinedAt.Should().Be(Now);

        await _unitOfWork.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_WithoutDisplayName_UsesPersonalWorkspaceAndEmailLocalPart()
    {
        var result = await Handler().HandleAsync(
            new RegisterCommand("alex@solarclean.demo", "SolarX-Demo-2026", "   "));

        result.IsSuccess.Should().BeTrue();
        _createdWorkspace!.Name.Should().Be("Personal workspace");
        _createdUser!.DisplayName.Should().Be("alex");
        _createdWorkspace.Slug.Should().StartWith("personal-workspace-");
    }

    [Fact]
    public async Task Handle_ExistingEmail_ReturnsEmailTakenWithoutWriting()
    {
        _users.ExistsByNormalizedEmailAsync("alex@solarclean.demo", Arg.Any<CancellationToken>())
            .Returns(true);

        var result = await Handler().HandleAsync(
            new RegisterCommand("alex@solarclean.demo", "SolarX-Demo-2026", "Alex"));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("email_taken");
        await _users.DidNotReceive().AddAsync(Arg.Any<User>(), Arg.Any<CancellationToken>());
        await _unitOfWork.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_UniqueConstraintRace_ReturnsEmailTaken()
    {
        _unitOfWork.SaveChangesAsync(Arg.Any<CancellationToken>())
            .ThrowsAsync(new DuplicateEmailException("duplicate"));

        var result = await Handler().HandleAsync(
            new RegisterCommand("alex@solarclean.demo", "SolarX-Demo-2026", "Alex"));

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("email_taken");
    }

    private RegisterHandler Handler() =>
        new(_users, _workspaces, _demoSeeder, _passwordHasher, _clock, _unitOfWork, _logger);
}
