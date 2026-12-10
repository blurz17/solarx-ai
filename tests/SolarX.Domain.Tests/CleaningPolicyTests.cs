using FluentAssertions;
using SolarX.Domain.Recommendations;

namespace SolarX.Domain.Tests;

/// <summary>
/// Unit tests for the cleaning-recommendation band thresholds (P5-01).
/// Pure policy, no HTTP or EF Core.
/// </summary>
public sealed class CleaningPolicyTests
{
    [Fact]
    public async Task ClassifyBand_UrgentWhenSoilingAboveUrgentThreshold()
    {
        var band = CleaningPolicy.ClassifyBand(0.25, null,
            CleaningPolicy.UrgentSoilingRatioThreshold,
            CleaningPolicy.SoonSoilingRatioThreshold,
            CleaningPolicy.MonitorSoilingRatioThreshold,
            CleaningPolicy.UrgentDaysSinceClean);
        band.Should().Be("urgent");
    }

    [Fact]
    public async Task ClassifyBand_UrgentWhenOverdueForCleaning()
    {
        var band = CleaningPolicy.ClassifyBand(0.01, 31,
            CleaningPolicy.UrgentSoilingRatioThreshold,
            CleaningPolicy.SoonSoilingRatioThreshold,
            CleaningPolicy.MonitorSoilingRatioThreshold,
            CleaningPolicy.UrgentDaysSinceClean);
        band.Should().Be("urgent");
    }

    [Fact]
    public async Task ClassifyBand_SoonWhenSoilingAboveSoonThreshold()
    {
        var band = CleaningPolicy.ClassifyBand(0.15, null,
            CleaningPolicy.UrgentSoilingRatioThreshold,
            CleaningPolicy.SoonSoilingRatioThreshold,
            CleaningPolicy.MonitorSoilingRatioThreshold,
            CleaningPolicy.UrgentDaysSinceClean);
        band.Should().Be("soon");
    }

    [Fact]
    public async Task ClassifyBand_MonitorWhenSoilingAboveMonitorThreshold()
    {
        var band = CleaningPolicy.ClassifyBand(0.07, null,
            CleaningPolicy.UrgentSoilingRatioThreshold,
            CleaningPolicy.SoonSoilingRatioThreshold,
            CleaningPolicy.MonitorSoilingRatioThreshold,
            CleaningPolicy.UrgentDaysSinceClean);
        band.Should().Be("monitor");
    }

    [Fact]
    public async Task ClassifyBand_OkWhenBelowAllThresholds()
    {
        var band = CleaningPolicy.ClassifyBand(0.01, null,
            CleaningPolicy.UrgentSoilingRatioThreshold,
            CleaningPolicy.SoonSoilingRatioThreshold,
            CleaningPolicy.MonitorSoilingRatioThreshold,
            CleaningPolicy.UrgentDaysSinceClean);
        band.Should().Be("ok");
    }

    [Fact]
    public void ClassifyBand_ExactlyAtThresholdIsNotAbove()
    {
        // ">" is strict, so a ratio exactly at a threshold falls to the next band down.
        // 0.10 is not > 0.20 (urgent), not > 0.10 (soon), but is > 0.05 (monitor).
        var band = CleaningPolicy.ClassifyBand(0.10, null,
            CleaningPolicy.UrgentSoilingRatioThreshold,
            CleaningPolicy.SoonSoilingRatioThreshold,
            CleaningPolicy.MonitorSoilingRatioThreshold,
            CleaningPolicy.UrgentDaysSinceClean);
        band.Should().Be("monitor");
    }
}
