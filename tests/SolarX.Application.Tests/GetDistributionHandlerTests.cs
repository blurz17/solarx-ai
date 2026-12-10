using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class GetDistributionHandlerTests
{
    private readonly IReadingRepository _readings = Substitute.For<IReadingRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly Guid _workspaceId = Guid.NewGuid();
    private readonly GetDistributionHandler _handler;

    public GetDistributionHandlerTests()
    {
        _workspaces.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember { WorkspaceId = _workspaceId });
        _handler = new GetDistributionHandler(_readings, _workspaces);
    }

    [Fact]
    public async Task HandleAsync_ReturnsHistogramAndStats()
    {
        // Values 0..99 → 10 bins of width 10, uniform.
        var values = Enumerable.Range(0, 100).Select(v => (double)v).ToList();

        _readings.FindFeatureValuesAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(values);

        var result = await _handler.HandleAsync(
            new GetDistributionQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 30),
                "irradiation",
                10,
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var dist = result.Value!;
        dist.Feature.Should().Be("irradiation");
        dist.Unit.Should().Be("kW/m²");
        dist.Bins.Should().HaveCount(10);
        dist.Bins.Sum(b => b.Count).Should().Be(100);
        dist.Stats.Min.Should().Be(0);
        dist.Stats.Max.Should().Be(99);
        dist.Stats.Mean.Should().BeApproximately(49.5, 1e-9);
        dist.Stats.Median.Should().BeApproximately(49.5, 1e-9);
        dist.Stats.Count.Should().Be(100);
    }

    [Fact]
    public async Task HandleAsync_EmptyWorkspace_ReturnsZeros()
    {
        _readings.FindFeatureValuesAsync(
                Arg.Any<Guid>(),
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns([]);

        var result = await _handler.HandleAsync(
            new GetDistributionQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "hour", 20, null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var dist = result.Value!;
        dist.Bins.Should().BeEmpty();
        dist.Stats.Min.Should().Be(0);
        dist.Stats.Max.Should().Be(0);
        dist.Stats.Count.Should().Be(0);
    }

    [Fact]
    public async Task HandleAsync_UnknownFeature_ReturnsBadRequestWithAllowedNames()
    {
        var result = await _handler.HandleAsync(
            new GetDistributionQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "nonsense", 20, null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("bad_request");
        result.Error.Message.Should().Contain("irradiation");
        result.Error.Message.Should().Contain("hour");
    }

    [Fact]
    public async Task HandleAsync_Bins_ClampedToAllowedRange()
    {
        var values = new[] { 1.0, 2.0, 3.0 };
        _readings.FindFeatureValuesAsync(
                Arg.Any<Guid>(),
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(values);

        // bins = 1000 → clamped to 100; bins = 1 → clamped to 5.
        foreach (var requested in new[] { 1, 1000 })
        {
            var result = await _handler.HandleAsync(
                new GetDistributionQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "irradiation", requested, null),
                CancellationToken.None);
            result.IsSuccess.Should().BeTrue();
            result.Value!.Bins.Should().HaveCount(requested == 1 ? 5 : 100);
        }
    }

    [Fact]
    public async Task HandleAsync_NoWorkspace_ReturnsNotFound()
    {
        var workspacesNoMember = Substitute.For<IWorkspaceRepository>();
        workspacesNoMember.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);
        var handler = new GetDistributionHandler(_readings, workspacesNoMember);

        var result = await handler.HandleAsync(
            new GetDistributionQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), "irradiation", 20, null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("not_found");
    }
}
