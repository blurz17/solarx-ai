using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Application.Common;
using SolarX.Domain.Identity;
using SolarX.Domain.Readings;

namespace SolarX.Application.Tests;

public sealed class GetScatterHandlerTests
{
    private readonly IReadingRepository _readings = Substitute.For<IReadingRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly Guid _workspaceId = Guid.NewGuid();
    private readonly GetScatterHandler _handler;

    public GetScatterHandlerTests()
    {
        _workspaces.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember { WorkspaceId = _workspaceId });
        _handler = new GetScatterHandler(_readings, _workspaces);
    }

    private static IReadOnlyList<Reading> Readings(int count) =>
        Enumerable.Range(0, count)
            .Select(i => new Reading
            {
                Irradiation = i * 0.1,
                AcPowerKw = i * 10.0,
                SourceKey = $"INV-{i}",
                Timestamp = new DateTimeOffset(2026, 11, 10, 0, 0, 0, TimeSpan.Zero).AddSeconds(i),
            })
            .ToList();

    [Fact]
    public async Task HandleAsync_ReturnsAllPoints_UnderMaxPoints()
    {
        _readings.FindByWorkspaceAndTimeRangeAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(Readings(5));

        var result = await _handler.HandleAsync(
            new GetScatterQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 30),
                "irradiation",
                "acPower",
                1000,
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var scatter = result.Value!;
        scatter.X.Should().Be("irradiation");
        scatter.Y.Should().Be("acPower");
        scatter.TotalPoints.Should().Be(5);
        scatter.Sampled.Should().BeFalse();
        scatter.Points.Should().HaveCount(5);
        scatter.Points[0].X.Should().Be(0);
        scatter.Points[0].Y.Should().Be(0);
        scatter.Points[4].X.Should().Be(0.4);
        scatter.Points[4].Y.Should().Be(40);
    }

    [Fact]
    public async Task HandleAsync_RelativeHumidityAxis_ReturnsHumidityValues()
    {
        _readings.FindByWorkspaceAndTimeRangeAsync(
                _workspaceId, Arg.Any<DateOnly>(), Arg.Any<DateOnly>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new[]
            {
                new Reading { Irradiation = 0.3, RelativeHumidity = 45 },
                new Reading { Irradiation = 0.7, RelativeHumidity = 82 },
            });

        var result = await _handler.HandleAsync(new GetScatterQuery(
            Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "irradiation", "relativeHumidity", 1000, null));

        result.IsSuccess.Should().BeTrue();
        result.Value!.Y.Should().Be("relativeHumidity");
        result.Value.Points.Select(point => point.Y).Should().Equal(45, 82);
    }

    [Fact]
    public async Task HandleAsync_StrideSampling_DeterministicAndCapped()
    {
        _readings.FindByWorkspaceAndTimeRangeAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(Readings(100));

        // maxPoints=50 (≥ the 50 minimum) → stride = ceil(100/50) = 2,
        // indices 0,2,4,...,98 → 50 points.
        var result = await _handler.HandleAsync(
            new GetScatterQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 30),
                "irradiation",
                "acPower",
                50,
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var scatter = result.Value!;
        scatter.TotalPoints.Should().Be(100);
        scatter.Sampled.Should().BeTrue();
        scatter.Points.Should().HaveCount(50);
        scatter.Points.Select(p => p.X).Should().Equal(
            Enumerable.Range(0, 50).Select(i => i * 2 * 0.1).ToArray());
    }

    [Fact]
    public async Task HandleAsync_SameRequest_ReturnsSamePoints()
    {
        _readings.FindByWorkspaceAndTimeRangeAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(Readings(100));

        var first = (await _handler.HandleAsync(
            new GetScatterQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "irradiation", "acPower", 10, null),
            CancellationToken.None)).Value!;
        var second = (await _handler.HandleAsync(
            new GetScatterQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "irradiation", "acPower", 10, null),
            CancellationToken.None)).Value!;

        first.Points.Should().BeEquivalentTo(second.Points);
        first.Sampled.Should().BeTrue();
    }

    [Fact]
    public async Task HandleAsync_MaxPoints_ClampedToAllowedRange()
    {
        _readings.FindByWorkspaceAndTimeRangeAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(Readings(100));

        foreach (var requested in new[] { 1, 10000 })
        {
            var result = await _handler.HandleAsync(
                new GetScatterQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "irradiation", "acPower", requested, null),
                CancellationToken.None);
            result.IsSuccess.Should().BeTrue();
            result.Value!.Points.Should().HaveCount(requested == 1 ? 50 : 100);
        }
    }

    [Fact]
    public async Task HandleAsync_UnknownX_ReturnsBadRequestWithAllowedNames()
    {
        var result = await _handler.HandleAsync(
            new GetScatterQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "nonsense", "acPower", 1000, null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("bad_request");
        result.Error.Message.Should().Contain("irradiation");
        result.Error.Message.Should().Contain("acPower");
    }

    [Fact]
    public async Task HandleAsync_NoWorkspace_ReturnsNotFound()
    {
        var workspacesNoMember = Substitute.For<IWorkspaceRepository>();
        workspacesNoMember.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);
        var handler = new GetScatterHandler(_readings, workspacesNoMember);

        var result = await handler.HandleAsync(
            new GetScatterQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "irradiation", "acPower", 1000, null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("not_found");
    }
}
