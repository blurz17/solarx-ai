using FluentAssertions;
using NSubstitute;
using SolarX.Application.Abstractions;
using SolarX.Application.Audits;
using SolarX.Domain.Audit;

namespace SolarX.Application.Tests;

public sealed class FleetAuditRunnerTests
{
    private static AuditReading Reading(
        string source,
        double acPower,
        double irradiation = 0.8,
        string plantId = "4135001") => new(
        new DateTime(2020, 6, 13, 12, 0, 0),
        plantId,
        source,
        acPower,
        Irradiation: irradiation,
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

    [Fact]
    public async Task RunAsync_AveragesPerReadingRatios_ForFleetPerformance()
    {
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([100.0, 100.0], new Dictionary<string, IReadOnlyList<double>>()));

        var runner = new FleetAuditRunner(client);

        var result = await runner.RunAsync([Reading("A", 10), Reading("B", 20)], null, null);

        // mean(0.10, 0.20) = 0.15; averaging the powers first would give 0.30.
        result.Value.Summary.FleetPerformanceRatio.Should().Be(0.15);
    }

    [Fact]
    public async Task RunAsync_ClipsExpectedPowerToAtLeastOneKilowatt()
    {
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([0.4], new Dictionary<string, IReadOnlyList<double>>()));

        var runner = new FleetAuditRunner(client);

        var result = await runner.RunAsync([Reading("A", 5)], null, null);

        var inverter = result.Value.Inverters.Single();
        inverter.ExpectedKw.Should().Be(1.0);
        inverter.LossKw.Should().Be(-4.0);
        inverter.PerformanceRatio.Should().Be(5.0);
    }

    [Fact]
    public async Task RunAsync_ExcludesNightRowsFromInferenceAndSummary()
    {
        AiInferenceRequest? captured = null;
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Do<AiInferenceRequest>(request => captured = request), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([100.0], new Dictionary<string, IReadOnlyList<double>>()));

        var runner = new FleetAuditRunner(client);
        var readings = new[]
        {
            Reading("A", 90),
            Reading("B", 0, irradiation: 0.01),
        };

        var result = await runner.RunAsync(readings, null, null);

        captured!.Rows.Should().HaveCount(1);
        result.Value.Summary.ActiveReadings.Should().Be(1);
        result.Value.Summary.DaytimeOutageReadings.Should().Be(0);
        result.Value.Inverters.Should().ContainSingle(i => i.SourceKey == "A");
    }

    [Fact]
    public async Task RunAsync_ScopesAvailablePlantsToTheFilteredPlant()
    {
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([100.0], new Dictionary<string, IReadOnlyList<double>>()));

        var runner = new FleetAuditRunner(client);
        var readings = new[]
        {
            Reading("A", 95, plantId: "4135001"),
            Reading("B", 95, plantId: "4136001"),
        };

        var result = await runner.RunAsync(readings, null, plantId: "4136001");

        result.Value.AvailablePlants.Should().Equal("4136001");
        result.Value.Inverters.Should().ContainSingle(i => i.PlantId == "4136001");
        result.Value.Summary.ActiveReadings.Should().Be(1);
    }

    [Fact]
    public async Task ExpectedPowerPerReadingAsync_ReturnsExpectedPowerForDaytimeReadingsOnly()
    {
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([100.0, 200.0], new Dictionary<string, IReadOnlyList<double>>()));

        var runner = new FleetAuditRunner(client);
        var readings = new[]
        {
            Reading("A", 90, irradiation: 0.8),   // daytime
            Reading("B", 0, irradiation: 0.01),    // night — excluded
            Reading("C", 80, irradiation: 0.6),    // daytime
        };

        var powers = await runner.ExpectedPowerPerReadingAsync(readings, null, null);

        powers.Should().Equal([100.0, 200.0]); // aligned to daytime readings A, C
    }

    [Fact]
    public async Task ExpectedPowerPerReadingAsync_ClipsExpectedPowerToAtLeastOneKilowatt()
    {
        var client = Substitute.For<IAiInferenceClient>();
        client.InferAsync(Arg.Any<AiInferenceRequest>(), Arg.Any<CancellationToken>())
            .Returns(new AiInferenceResult([0.4], new Dictionary<string, IReadOnlyList<double>>()));

        var runner = new FleetAuditRunner(client);

        var powers = await runner.ExpectedPowerPerReadingAsync(
            [Reading("A", 5, irradiation: 0.8)], null, null);

        powers.Should().Equal([1.0]);
    }

    [Fact]
    public async Task ExpectedPowerPerReadingAsync_ReturnsEmpty_WhenNoDaylightRows()
    {
        var runner = new FleetAuditRunner(Substitute.For<IAiInferenceClient>());

        var powers = await runner.ExpectedPowerPerReadingAsync(
            [Reading("A", 100, irradiation: 0.01)], null, null);

        powers.Should().BeEmpty();
    }
}
