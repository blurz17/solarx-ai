using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Audits;
using SolarX.Domain.Audit;

namespace SolarX.Application.Tests;

public sealed class FleetAuditRunnerTests
{
    private static AuditReading Reading(string source, double acPower) => new(
        new DateTime(2020, 6, 13, 12, 0, 0),
        "4135001",
        source,
        acPower,
        Irradiation: 0.8,
        AmbientTemperature: 30,
        ModuleTemperature: 50,
        RelativeHumidity: 40,
        CloudCover: 20,
        WindSpeed: 10);

    [Fact]
    public async Task RunAsync_ClassifiesInvertersAndSortsByLoss()
    {
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([100.0, 100.0, 100.0], new Dictionary<string, IReadOnlyList<double>>()));

        var runner = new FleetAuditRunner(client);
        var readings = new[]
        {
            Reading("A", 95),
            Reading("B", 80),
            Reading("C", 70),
        };

        var result = await runner.RunAsync(readings, "gradient-boosting", plantId: null);

        result.IsSuccess.Should().BeTrue();
        var audit = result.Value;

        audit.Inverters.Select(i => i.SourceKey).Should().Equal("C", "B", "A");
        audit.Inverters[0].Status.Should().Be(InverterStatus.Critical);
        audit.Inverters[1].Status.Should().Be(InverterStatus.Warning);
        audit.Inverters[2].Status.Should().Be(InverterStatus.Healthy);

        audit.Summary.ActiveReadings.Should().Be(3);
        audit.Summary.InverterCount.Should().Be(3);
        audit.Summary.HealthyInverters.Should().Be(1);
        audit.Summary.WarningInverters.Should().Be(1);
        audit.Summary.CriticalInverters.Should().Be(1);
        audit.AvailablePlants.Should().Equal("4135001");
    }

    [Fact]
    public async Task RunAsync_ReturnsBadRequest_WhenNoDaylightRowsExist()
    {
        var runner = new FleetAuditRunner(Substitute.For<IAiInferenceClient>());
        var reading = Reading("A", 100) with { Irradiation = 0.01 };

        var result = await runner.RunAsync([reading], null, null);

        result.IsSuccess.Should().BeFalse();
        result.Error!.Message.Should().Contain("No active daylight rows");
    }
}
