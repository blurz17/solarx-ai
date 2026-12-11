using SolarX.Domain.Recommendations;

namespace SolarX.Application.Recommendations;

/// <summary>
/// Tunable cleaning-recommendation thresholds. Bound to the <c>Cleaning:</c>
/// configuration section. The defaults mirror <see cref="CleaningPolicy"/> and
/// are documented there; the documented "needs cleaning" soiling threshold is
/// <c>1 - LossPolicy.HealthyPerformanceRatio = 0.10</c>.
/// </summary>
public sealed class CleaningOptions
{
    public double UrgentSoilingRatioThreshold { get; set; } = CleaningPolicy.UrgentSoilingRatioThreshold;
    public double SoonSoilingRatioThreshold { get; set; } = CleaningPolicy.SoonSoilingRatioThreshold;
    public double MonitorSoilingRatioThreshold { get; set; } = CleaningPolicy.MonitorSoilingRatioThreshold;
    public int UrgentDaysSinceClean { get; set; } = CleaningPolicy.UrgentDaysSinceClean;
}
