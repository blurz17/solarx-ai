using FluentAssertions;
using SolarX.Domain.Loss;

namespace SolarX.Domain.Tests;

public sealed class LossPolicyTests
{
    [Fact]
    public void Assess_ReturnsStandby_BelowStartupThreshold()
    {
        var result = LossPolicy.Assess(actualKw: 0, expectedKw: 10, irradiation: 0.01, tempDiff: 5);

        result.Status.Should().Be(LossStatus.Standby);
        result.PerformanceRatio.Should().Be(1.0);
        result.LossPercent.Should().Be(0.0);
    }

    [Fact]
    public void Assess_ReturnsOutage_WhenActualIsNearZero()
    {
        var result = LossPolicy.Assess(actualKw: 0.5, expectedKw: 100, irradiation: 0.8, tempDiff: 10);

        result.Status.Should().Be(LossStatus.CriticalOutage);
        result.Status.ToCode().Should().Be("CRITICAL_OUTAGE");
    }

    [Fact]
    public void Assess_ReturnsHealthy_AtNinetyPercent()
    {
        var result = LossPolicy.Assess(actualKw: 90, expectedKw: 100, irradiation: 0.8, tempDiff: 10);

        result.Status.Should().Be(LossStatus.Healthy);
        result.LossKw.Should().Be(10);
        result.LossPercent.Should().Be(10.0);
        result.PerformanceRatio.Should().Be(0.9);
    }

    [Fact]
    public void Assess_ReturnsThermalWarning_WhenHeatBuildupIsHigh()
    {
        var result = LossPolicy.Assess(actualKw: 80, expectedKw: 100, irradiation: 0.8, tempDiff: 30);

        result.Status.Should().Be(LossStatus.Warning);
        result.Diagnosis.Should().Contain("panel heat buildup");
        result.Recommendation.Should().Contain("airflow");
    }

    [Fact]
    public void Assess_ReturnsSoilingWarning_WhenHeatBuildupIsNormal()
    {
        var result = LossPolicy.Assess(actualKw: 80, expectedKw: 100, irradiation: 0.8, tempDiff: 10);

        result.Status.Should().Be(LossStatus.Warning);
        result.Diagnosis.Should().Contain("dust/soiling");
    }

    [Fact]
    public void Assess_ReturnsCriticalUnderperformance_BelowWarningThreshold()
    {
        var result = LossPolicy.Assess(actualKw: 50, expectedKw: 100, irradiation: 0.8, tempDiff: 10);

        result.Status.Should().Be(LossStatus.CriticalUnderperformance);
        result.Status.ToCode().Should().Be("CRITICAL_UNDERPERFORMANCE");
    }

    [Fact]
    public void Assess_ReturnsStandby_WhenExpectedPowerIsBelowStartupFloor()
    {
        // Irradiation is high, but the expected output is under 15 kW.
        var result = LossPolicy.Assess(actualKw: 10, expectedKw: 12, irradiation: 0.8, tempDiff: 10);

        result.Status.Should().Be(LossStatus.Standby);
        result.Status.ToCode().Should().Be("STANDBY");
        result.LossKw.Should().Be(2);
        result.LossPercent.Should().Be(0.0);
        result.PerformanceRatio.Should().Be(1.0);
    }

    [Fact]
    public void Assess_ReportsNegativeLoss_WhenActualExceedsExpected()
    {
        var result = LossPolicy.Assess(actualKw: 120, expectedKw: 100, irradiation: 0.8, tempDiff: 10);

        result.Status.Should().Be(LossStatus.Healthy);
        result.LossKw.Should().Be(-20);
        result.LossPercent.Should().Be(0.0);
        result.PerformanceRatio.Should().Be(1.2);
    }
}
