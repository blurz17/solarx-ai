using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Analytics;
using SolarX.Application.Common;
using SolarX.Domain.Identity;
using SolarX.Domain.Readings;

namespace SolarX.Application.Tests;

public sealed class GetCorrelationHandlerTests
{
    private readonly IReadingRepository _readings = Substitute.For<IReadingRepository>();
    private readonly IWorkspaceRepository _workspaces = Substitute.For<IWorkspaceRepository>();
    private readonly Guid _workspaceId = Guid.NewGuid();
    private readonly GetCorrelationHandler _handler;

    public GetCorrelationHandlerTests()
    {
        _workspaces.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(new WorkspaceMember { WorkspaceId = _workspaceId });
        _handler = new GetCorrelationHandler(_readings, _workspaces);
    }

    [Fact]
    public async Task HandleAsync_ReturnsSymmetricMatrix_WithOneDiagonal()
    {
        // Perfectly correlated: y = x.
        var readings = new[]
        {
            new Reading { Irradiation = 1, ModuleTemperature = 10, AmbientTemperature = 20, AcPowerKw = 1 },
            new Reading { Irradiation = 2, ModuleTemperature = 20, AmbientTemperature = 40, AcPowerKw = 2 },
            new Reading { Irradiation = 3, ModuleTemperature = 30, AmbientTemperature = 60, AcPowerKw = 3 },
        };
        _readings.FindByWorkspaceAndTimeRangeAsync(
                _workspaceId,
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns(readings);

        var result = await _handler.HandleAsync(
            new GetCorrelationQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 30),
                ["irradiation", "acPower"],
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var matrix = result.Value!;
        matrix.Features.Should().Equal(["irradiation", "acPower"]);
        matrix.Matrix.Should().HaveCount(2);
        matrix.Matrix[0].Should().HaveCount(2);
        matrix.Matrix[0][0].Should().Be(1.0);
        matrix.Matrix[1][1].Should().Be(1.0);
        matrix.Matrix[0][1].Should().BeApproximately(1.0, 1e-9); // perfectly correlated
        matrix.Matrix[1][0].Should().BeApproximately(1.0, 1e-9); // symmetric
    }

    [Fact]
    public async Task HandleAsync_UnknownFeature_ReturnsBadRequestWithAllowedNames()
    {
        var result = await _handler.HandleAsync(
            new GetCorrelationQuery(
                Guid.NewGuid(),
                new DateOnly(2026, 11, 1),
                new DateOnly(2026, 11, 30),
                ["irradiation", "nonsense"],
                null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("bad_request");
        result.Error.Message.Should().Contain("nonsense");
        result.Error.Message.Should().Contain("acPower");
        result.Error.Message.Should().Contain("relativeHumidity");
    }

    [Fact]
    public async Task HandleAsync_IncludesRelativeHumidityAsAvailableFeature()
    {
        var readings = new[]
        {
            new Reading { Irradiation = 0.1, RelativeHumidity = 20 },
            new Reading { Irradiation = 0.2, RelativeHumidity = 40 },
            new Reading { Irradiation = 0.3, RelativeHumidity = 60 },
        };
        _readings.FindByWorkspaceAndTimeRangeAsync(
                _workspaceId, Arg.Any<DateOnly>(), Arg.Any<DateOnly>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(readings);

        var result = await _handler.HandleAsync(new GetCorrelationQuery(
            Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), ["irradiation", "relativeHumidity"], null));

        result.IsSuccess.Should().BeTrue();
        result.Value!.Features.Should().Equal("irradiation", "relativeHumidity");
        result.Value.Matrix[0][1].Should().BeApproximately(1, 1e-9);
    }

    [Fact]
    public async Task HandleAsync_LargeFeatureOffsets_ReturnsFiniteCorrelation()
    {
        var readings = new[]
        {
            new Reading { Irradiation = 1_000_000_000, AcPowerKw = 1_000_000_010 },
            new Reading { Irradiation = 1_000_000_001, AcPowerKw = 1_000_000_012 },
            new Reading { Irradiation = 1_000_000_002, AcPowerKw = 1_000_000_014 },
        };
        _readings.FindByWorkspaceAndTimeRangeAsync(
                _workspaceId, Arg.Any<DateOnly>(), Arg.Any<DateOnly>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(readings);

        var result = await _handler.HandleAsync(new GetCorrelationQuery(
            Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), ["irradiation", "acPower"], null));

        result.IsSuccess.Should().BeTrue();
        result.Value!.Matrix[0][1].Should().BeApproximately(1.0, 1e-12);
        result.Value.Matrix.SelectMany(row => row).Should().OnlyContain(value => double.IsFinite(value));
    }

    [Fact]
    public async Task HandleAsync_EmptyWorkspace_ReturnsEmptyMatrix()
    {
        _readings.FindByWorkspaceAndTimeRangeAsync(
                Arg.Any<Guid>(),
                Arg.Any<DateOnly>(),
                Arg.Any<DateOnly>(),
                Arg.Any<string>(),
                Arg.Any<CancellationToken>())
            .Returns([]);

        var result = await _handler.HandleAsync(
            new GetCorrelationQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), ["irradiation"], null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value!.Features.Should().Equal(["irradiation"]);
        result.Value.Matrix.Should().BeEquivalentTo(new[] { new[] { 1.0 } });
    }

    [Fact]
    public async Task HandleAsync_NoWorkspace_ReturnsNotFound()
    {
        var workspacesNoMember = Substitute.For<IWorkspaceRepository>();
        workspacesNoMember.FindFirstMembershipAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns((WorkspaceMember?)null);
        var handler = new GetCorrelationHandler(_readings, workspacesNoMember);

        var result = await handler.HandleAsync(
            new GetCorrelationQuery(Guid.NewGuid(), new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), ["irradiation"], null),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Code.Should().Be("not_found");
    }
}
