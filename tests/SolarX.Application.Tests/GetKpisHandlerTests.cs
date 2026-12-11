using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Application.Common;
using SolarX.Domain.Identity;
using SolarX.Domain.Soiling;

namespace SolarX.Application.Tests;

public sealed class GetKpisHandlerTests
{
    private readonly IDailyPanelSoilingRepository _soiling = Substitute.For<IDailyPanelSoilingRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly Guid _workspaceId = Guid.NewGuid();
    private readonly GetKpisHandler _handler;

    public GetKpisHandlerTests()
    {
        _workspaces.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember { WorkspaceId = _workspaceId });
        _handler = new GetKpisHandler(_soiling, _workspaces);
    }

    [Fact]
    public async Task HandleAsync_ReturnsKpis_WithConfidentDaysOnly()
    {
        var panelA = Guid.NewGuid();
        var panelB = Guid.NewGuid();
        var panelWithOnlyLowConfidenceRows = Guid.NewGuid();

        _soiling.FindByWorkspaceAndDateRange(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(
                new List<DailyPanelSoiling>
                {
                    new()
                    {
                        WorkspaceId = _workspaceId,
                        PanelId = panelA,
                        Date = new DateOnly(2026, 11, 10),
                        Readings = 96,
                        ExpectedKwh = 1000,
                        ActualKwh = 920,
                        Pr = 0.92,
                        SoilingRatio = 0.08,
                        Confidence = 0.9,
                        Suspect = false,
                        ComputedAt = new DateTimeOffset(2026, 11, 11, 0, 0, 0, TimeSpan.Zero),
                    },
                    new()
                    {
                        WorkspaceId = _workspaceId,
                        PanelId = panelB,
                        Date = new DateOnly(2026, 11, 10),
                        Readings = 96,
                        ExpectedKwh = 1000,
                        ActualKwh = 950,
                        Pr = 0.95,
                        SoilingRatio = 0.05,
                        Confidence = 0.9,
                        Suspect = false,
                        ComputedAt = new DateTimeOffset(2026, 11, 11, 0, 0, 0, TimeSpan.Zero),
                    },
                    // Low-confidence day: excluded from KPI averages.
                    new()
                    {
                        WorkspaceId = _workspaceId,
                        PanelId = panelA,
                        Date = new DateOnly(2026, 11, 9),
                        Readings = 10,
                        ExpectedKwh = 100,
                        ActualKwh = 50,
                        Pr = 0.5,
                        SoilingRatio = 0.5,
                        Confidence = 0.1,
                        Suspect = false,
                        ComputedAt = new DateTimeOffset(2026, 11, 10, 0, 0, 0, TimeSpan.Zero),
                    },
                    // This panel is counted in the date-window inventory total, but its low-confidence row contributes to no other KPI.
                    new()
                    {
                        WorkspaceId = _workspaceId,
                        PanelId = panelWithOnlyLowConfidenceRows,
                        Date = new DateOnly(2026, 11, 10),
                        Readings = 10,
                        ExpectedKwh = 100,
                        ActualKwh = 50,
                        Pr = 0.5,
                        SoilingRatio = 0.5,
                        Confidence = 0.1,
                        Suspect = false,
                        ComputedAt = new DateTimeOffset(2026, 11, 10, 0, 0, 0, TimeSpan.Zero),
                    },
                });

        var result = await _handler.HandleAsync(
            new GetKpisQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 10),
                new DateOnly(2026, 11, 10),
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var kpis = result.Value!;
        kpis.TotalPanels.Should().Be(3);
        kpis.AverageSoilingRatio.Should().BeApproximately(0.065, 1e-9); // mean(0.08, 0.05)
        kpis.PanelsRequiringCleaning.Should().Be(0); // 0.08 and 0.05 are not > 0.10
        kpis.FleetPerformanceRatio.Should().BeApproximately(0.935, 1e-9); // mean(0.92, 0.95)
        kpis.EnergyLostKwh.Should().Be(130); // (1000-920) + (1000-950)
    }

    [Fact]
    public async Task HandleAsync_EmptyWorkspace_ReturnsZeros()
    {
        _soiling.FindByWorkspaceAndDateRange(
                Arg.Any<Guid>(),
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns([]);

        var result = await _handler.HandleAsync(
            new GetKpisQuery(Guid.NewGuid(), new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 10), null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var kpis = result.Value!;
        kpis.TotalPanels.Should().Be(0);
        kpis.AverageSoilingRatio.Should().Be(0.0);
        kpis.PanelsRequiringCleaning.Should().Be(0);
        kpis.FleetPerformanceRatio.Should().Be(0.0);
        kpis.EnergyLostKwh.Should().Be(0.0);
    }

    [Fact]
    public async Task HandleAsync_NoWorkspace_ReturnsNotFound()
    {
        var workspacesNoMember = Substitute.For<IWorkspaceRepository>();
        workspacesNoMember.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);
        var handler = new GetKpisHandler(_soiling, workspacesNoMember);

        var result = await handler.HandleAsync(
            new GetKpisQuery(Guid.NewGuid(), new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 10), null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("not_found");
    }

    [Fact]
    public async Task HandleAsync_PanelsRequiringCleaning_ExceedsThreshold()
    {
        var panelA = Guid.NewGuid();

        _soiling.FindByWorkspaceAndDateRange(
                Arg.Any<Guid>(),
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(
                new List<DailyPanelSoiling>
                {
                    new()
                    {
                        WorkspaceId = _workspaceId,
                        PanelId = panelA,
                        Date = new DateOnly(2026, 11, 10),
                        Readings = 96,
                        ExpectedKwh = 1000,
                        ActualKwh = 850,
                        Pr = 0.85,
                        SoilingRatio = 0.15,
                        Confidence = 0.9,
                        Suspect = false,
                        ComputedAt = new DateTimeOffset(2026, 11, 11, 0, 0, 0, TimeSpan.Zero),
                    },
                });

        var result = await _handler.HandleAsync(
            new GetKpisQuery(Guid.NewGuid(), new DateOnly(2026, 11, 10), new DateOnly(2026, 11, 10), null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value!.PanelsRequiringCleaning.Should().Be(1); // 0.15 > 0.10
    }
}
