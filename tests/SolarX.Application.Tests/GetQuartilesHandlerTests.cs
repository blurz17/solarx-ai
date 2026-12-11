using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Application.Common;
using SolarX.Domain.Identity;

namespace SolarX.Application.Tests;

public sealed class GetQuartilesHandlerTests
{
    private readonly IReadingRepository _readings = Substitute.For<IReadingRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly Guid _workspaceId = Guid.NewGuid();
    private readonly GetQuartilesHandler _handler;

    public GetQuartilesHandlerTests()
    {
        _workspaces.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember { WorkspaceId = _workspaceId });
        _handler = new GetQuartilesHandler(_readings, _workspaces);
    }

    [Fact]
    public async Task HandleAsync_ReturnsSeries_InRequestedOrder()
    {
        var expected = new List<QuartileDto>
        {
            new("irradiation", 0, 0, 0.11, 0.41, 0.72, 1.09, 1.12, [1.11, 1.12]),
            new("ambientTemperature", 10, 10, 20, 25, 30, 40, 40, []),
        };

        _readings.FindQuartilesAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Is<IReadOnlyList<string>>(f => f.SequenceEqual(new[] { "irradiation", "ambientTemperature" })),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(expected);

        var result = await _handler.HandleAsync(
            new GetQuartilesQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 30),
                ["irradiation", "ambientTemperature"],
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var series = result.Value!;
        series.Should().HaveCount(2);
        series[0].Feature.Should().Be("irradiation");
        series[0].Q1.Should().Be(0.11);
        series[0].Median.Should().Be(0.41);
        series[0].Q3.Should().Be(0.72);
        series[0].WhiskerMin.Should().Be(0);
        series[0].WhiskerMax.Should().Be(1.09);
        series[0].Outliers.Should().Equal([1.11, 1.12]);
        series[1].Feature.Should().Be("ambientTemperature");
    }

    [Fact]
    public async Task HandleAsync_UnknownFeature_ReturnsBadRequestWithAllowedNames()
    {
        var result = await _handler.HandleAsync(
            new GetQuartilesQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 30),
                ["irradiation", "nonsense"],
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("bad_request");
        result.Error.Message.Should().Contain("nonsense");
        result.Error.Message.Should().Contain("irradiation");
        result.Error.Message.Should().Contain("relativeHumidity");
        result.Error.Message.Should().Contain("tempDiff");
    }

    [Fact]
    public async Task HandleAsync_EmptyWorkspace_ReturnsEmptySeries()
    {
        _readings.FindQuartilesAsync(
                Arg.Any<Guid>(),
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<IReadOnlyList<string>>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns([]);

        var result = await _handler.HandleAsync(
            new GetQuartilesQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), ["irradiation"], null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().BeEmpty();
    }

    [Fact]
    public async Task HandleAsync_NoWorkspace_ReturnsNotFound()
    {
        var workspacesNoMember = Substitute.For<IWorkspaceRepository>();
        workspacesNoMember.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);
        var handler = new GetQuartilesHandler(_readings, workspacesNoMember);

        var result = await handler.HandleAsync(
            new GetQuartilesQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), ["irradiation"], null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("not_found");
    }
}
