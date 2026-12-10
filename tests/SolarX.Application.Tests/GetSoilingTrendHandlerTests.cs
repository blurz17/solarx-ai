using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class GetSoilingTrendHandlerTests
{
    private readonly IDailyPanelSoilingRepository _soiling = Substitute.For<IDailyPanelSoilingRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly Guid _workspaceId = Guid.NewGuid();
    private readonly GetSoilingTrendHandler _handler;

    public GetSoilingTrendHandlerTests()
    {
        _workspaces.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember { WorkspaceId = _workspaceId });
        _handler = new GetSoilingTrendHandler(_soiling, _workspaces);
    }

    [Fact]
    public async Task HandleAsync_ReturnsTrendPoints_GroupedByDay()
    {
        var panelA = Guid.NewGuid();
        var panelB = Guid.NewGuid();

        _soiling.FindTrendAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(
                new List<TrendPoint>
                {
                    new(new DateOnly(2026, 11, 10), 0.08, 0.11, 1, 0.92),
                    new(new DateOnly(2026, 11, 11), 0.04, 0.07, 0, 0.95),
                });

        var result = await _handler.HandleAsync(
            new GetSoilingTrendQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 10),
                new DateOnly(2026, 11, 11),
                "day",
                null,
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var trend = result.Value!;
        trend.Granularity.Should().Be("day");
        trend.Points.Should().HaveCount(2);
        trend.Points[0].Date.Should().Be(new DateOnly(2026, 11, 10));
        trend.Points[0].AverageSoilingRatio.Should().Be(0.08);
        trend.Points[0].P90SoilingRatio.Should().Be(0.11);
        trend.Points[0].PanelsRequiringCleaning.Should().Be(1);
        trend.Points[0].Confidence.Should().Be(0.92);
        trend.Points[1].Date.Should().Be(new DateOnly(2026, 11, 11));
    }

    [Fact]
    public async Task HandleAsync_WeekGranularity_PassesWeekToRepository()
    {
        _soiling.FindTrendAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Is<string>(g => g == "week"),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns([]);

        var result = await _handler.HandleAsync(
            new GetSoilingTrendQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 30),
                "week",
                null,
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value!.Granularity.Should().Be("week");
    }

    [Fact]
    public async Task HandleAsync_DefaultGranularity_IsDay()
    {
        _soiling.FindTrendAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Is<string>(g => g == "day"),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns([]);

        var result = await _handler.HandleAsync(
            new GetSoilingTrendQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 1),
                null,
                null,
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public async Task HandleAsync_EmptyWorkspace_ReturnsEmptyPoints()
    {
        _soiling.FindTrendAsync(
                Arg.Any<Guid>(),
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns([]);

        var result = await _handler.HandleAsync(
            new GetSoilingTrendQuery(Guid.NewGuid(), new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 10), "day", null, null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value!.Points.Should().BeEmpty();
    }

    [Fact]
    public async Task HandleAsync_NoWorkspace_ReturnsNotFound()
    {
        var workspacesNoMember = Substitute.For<IWorkspaceRepository>();
        workspacesNoMember.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);
        var handler = new GetSoilingTrendHandler(_soiling, workspacesNoMember);

        var result = await handler.HandleAsync(
            new GetSoilingTrendQuery(Guid.NewGuid(), new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 10), "day", null, null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("not_found");
    }
}
