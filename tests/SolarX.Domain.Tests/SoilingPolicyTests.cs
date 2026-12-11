using FluentAssertions;
using SolarX.Domain.Soiling;

namespace SolarX.Domain.Tests;

public sealed class SoilingPolicyTests
{
    private static SoilingReading Reading(
        double irradiation,
        double actualKw,
        double expectedKw,
        double cloudCover = 0,
        int hour = 12) =>
        new(new DateTime(2026, 11, 10, hour, 0, 0), irradiation, actualKw, expectedKw, cloudCover);

    [Fact]
    public void Compute_KnownFixture_ReturnsHandComputedSoilingRatio()
    {
        // 10 daytime readings, every reading at PR = 0.9 (10 % soiling), no penalties.
        var readings = Enumerable.Range(0, 10)
            .Select(i => Reading(irradiation: 0.8, actualKw: 90, expectedKw: 100))
            .ToList();

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.DaytimeReadings.Should().Be(10);
        result.ExpectedKwh.Should().Be(1000);
        result.ActualKwh.Should().Be(900);
        result.Pr.Should().BeApproximately(0.9, 1e-9);
        result.SoilingRatio.Should().BeApproximately(0.1, 1e-9); // clamp01(1 - 0.9)
        result.Confidence.Should().BeApproximately(10.0 / 48.0, 1e-6); // ~0.2083
        result.Suspect.Should().BeFalse();
    }

    [Fact]
    public void Compute_OverProduction_ClampsSoilingToZero()
    {
        // Actual exceeds expected (PR = 1.2): PR clamps to [0, 1.5] and soiling cannot be negative.
        var readings = new[]
        {
            Reading(irradiation: 0.8, actualKw: 120, expectedKw: 100),
        };

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.Pr.Should().BeApproximately(1.2, 1e-9);
        result.SoilingRatio.Should().Be(0.0); // clamp01(1 - 1.2) = clamp01(-0.2) = 0
    }

    [Fact]
    public void Compute_OutageReadings_ExcludedFromAverage()
    {
        // One healthy reading (PR 0.9) plus one outage reading (actual ~ 0).
        var readings = new[]
        {
            Reading(irradiation: 0.8, actualKw: 90, expectedKw: 100),
            Reading(irradiation: 0.8, actualKw: 0, expectedKw: 100),
        };

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.OutageReadings.Should().Be(1);
        result.DaytimeReadings.Should().Be(2);
        result.Pr.Should().BeApproximately(0.9, 1e-9); // outage excluded → average over healthy reading only
        result.SoilingRatio.Should().BeApproximately(0.1, 1e-9);
        result.Confidence.Should().BeApproximately(1.0 / 48.0, 1e-9); // one of two daytime readings is an outage
    }

    [Fact]
    public void Compute_FullyOvercastDay_HasZeroConfidence()
    {
        var readings = Enumerable.Range(0, SoilingPolicy.DaytimeReadingsPerDay)
            .Select(i => Reading(irradiation: 0.8, actualKw: 90, expectedKw: 100, cloudCover: 60))
            .ToList();

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.Confidence.Should().Be(0.0);
    }

    [Fact]
    public void Compute_HalfDayOutages_HalvesConfidence()
    {
        var readings = Enumerable.Range(0, SoilingPolicy.DaytimeReadingsPerDay)
            .Select(i => Reading(
                irradiation: 0.8,
                actualKw: i < SoilingPolicy.DaytimeReadingsPerDay / 2 ? 0 : 90,
                expectedKw: 100))
            .ToList();

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.Confidence.Should().BeApproximately(0.5, 1e-9);
    }

    [Fact]
    public void Compute_CleanFullDay_HasFullConfidence()
    {
        var readings = Enumerable.Range(0, SoilingPolicy.DaytimeReadingsPerDay)
            .Select(i => Reading(irradiation: 0.8, actualKw: 90, expectedKw: 100, cloudCover: 59.9))
            .ToList();

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.Confidence.Should().Be(1.0);
    }

    [Fact]
    public void Compute_SuspectReadings_ExcludedFromAverage()
    {
        // One moderate reading (PR 0.85) plus one broken-sensor reading (PR 0.1 = 90 % "soiling").
        var readings = new[]
        {
            Reading(irradiation: 0.8, actualKw: 85, expectedKw: 100),
            Reading(irradiation: 0.8, actualKw: 10, expectedKw: 100),
        };

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.SuspectReadings.Should().Be(1);
        result.Pr.Should().BeApproximately(0.85, 1e-9); // suspect excluded → average over moderate reading only
        result.SoilingRatio.Should().BeApproximately(0.15, 1e-9); // clamp01(1 - 0.85)
        result.Suspect.Should().BeTrue();
    }

    [Fact]
    public void Compute_NightReadings_ZeroConfidence()
    {
        // No daytime readings (irradiation at or below 0.05).
        var readings = new[]
        {
            Reading(irradiation: 0.01, actualKw: 0, expectedKw: 0),
        };

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.DaytimeReadings.Should().Be(0);
        result.Confidence.Should().Be(0.0);
        result.SoilingRatio.Should().Be(0.0);
    }

    [Fact]
    public void Compute_LowConfidence_DayStillStored()
    {
        // Only 10 daytime readings → confidence ~0.104, below the 0.5 KPI floor.
        var readings = Enumerable.Range(0, 10)
            .Select(i => Reading(irradiation: 0.8, actualKw: 90, expectedKw: 100))
            .ToList();

        var result = SoilingPolicy.Compute(readings, date: new DateOnly(2026, 11, 10));

        result.Confidence.Should().BeLessThan(SoilingPolicy.MinConfidenceForKpi);
        result.SoilingRatio.Should().BeApproximately(0.1, 1e-9); // stored even though excluded from KPI averages
    }
}
