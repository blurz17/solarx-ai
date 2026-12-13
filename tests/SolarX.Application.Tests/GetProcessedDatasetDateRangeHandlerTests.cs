using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class GetProcessedDatasetDateRangeHandlerTests
{
    private readonly IReadingRepository _readings = Substitute.For<IReadingRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly Guid _workspaceId = Guid.NewGuid();

    [Fact]
    public async Task HandleAsync_ReturnsProcessedDatasetBoundsForWorkspace()
    {
        _workspaces.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember { WorkspaceId = _workspaceId });
        _readings.FindProcessedDatasetDateRangeAsync(_workspaceId, Arg.Any<CancellationToken>())
            .Returns((new DateOnly(2020, 6, 13), new DateOnly(2020, 6, 17)));
        var handler = new GetProcessedDatasetDateRangeHandler(_readings, _workspaces);

        var result = await handler.HandleAsync(Guid.NewGuid());

        result.IsSuccess.Should().BeTrue();
        result.Value!.From.Should().Be(new DateOnly(2020, 6, 13));
        result.Value.To.Should().Be(new DateOnly(2020, 6, 17));
        await _readings.Received(1).FindProcessedDatasetDateRangeAsync(_workspaceId, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task HandleAsync_NoWorkspace_ReturnsNotFound()
    {
        _workspaces.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);
        var handler = new GetProcessedDatasetDateRangeHandler(_readings, _workspaces);

        var result = await handler.HandleAsync(Guid.NewGuid());

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("not_found");
        await _readings.DidNotReceive().FindProcessedDatasetDateRangeAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>());
    }
}
