using SolarX.Domain.Loss;

namespace SolarX.Domain.Soiling;

/// <summary>
/// Soiling ratio derivation (D1-a).
///
/// A trained model predicts AC_POWER from weather only and has never seen a soiling
/// label, so the soiling number must be derived. The derivation is deliberately
/// honest about that: if a real soiling sensor dataset arrives later, only the
/// formula body changes.
///
/// Formula:
///   expected_kw(t)   = model(weather(t))                     // weather-only expectation
///   pr(t)            = clamp(actual_kw(t) / expected_kw(t), 0, 1.5)
///   soiling_ratio(d) = clamp01( 1 - weighted_mean(pr over daytime readings of day d) )
///   confidence(d)    = min(1, daytimeReadings / 48) * (1 - cloudCoverPenalty) * (1 - outagePenalty)
///   cloudCoverPenalty = share of daytime readings with cloud cover >= 60% (clamped to [0, 1])
///   outagePenalty     = share of daytime readings classified as outages (clamped to [0, 1])
///
/// Rules:
///   - Only daytime readings (irradiation &gt; 0.05) count. Reuses LossPolicy.StandbyIrradiationThreshold.
///   - Outage readings (actual &lt;= 1.0 kW while expected &gt; 0) are excluded from the average — an
///     inverter that is off is not a dirty panel. Reuses LossPolicy outage classification, whose
///     1.0 kW deadband treats small residual output as effectively off.
///   - Readings in the LossPolicy critical underperformance band (PR &lt; WarningPerformanceRatio =
///     0.78) are flagged suspect and excluded from the average: a 90% "soiled" day is a broken
///     sensor, not dirt.
///   - Days with confidence &lt; MinConfidenceForKpi (0.5) are stored but excluded from KPI averages.
///
/// Failure modes:
///   - PR &gt; 1 (over-production) clamps soiling to 0.
///   - Zero usable daytime readings → confidence 0, ratio stored as 0.
///   - Model bias shifts every ratio equally; the number is a proxy, not a measurement.
///
/// UI copy: "derived from performance ratio, weather-corrected".
/// </summary>
public static class SoilingPolicy
{
    public const double DaytimeIrradiationThreshold = LossPolicy.StandbyIrradiationThreshold; // 0.05 kW/m²
    public const int DaytimeReadingsPerDay = 48;                                              // 30-minute cadence in bundled/uploaded data
    public const double CloudCoverPenaltyThreshold = 60.0;                                    // cloud cover is expressed as a percentage
    public const double MinConfidenceForKpi = 0.5;

    /// <summary>
    /// Computes the per-panel-per-day soiling ratio and confidence for a single day's readings.
    /// </summary>
    public static SoilingDayResult Compute(
        IReadOnlyList<SoilingReading> readings,
        DateOnly date)
    {
        var daytime = readings.Where(r => r.Irradiation > DaytimeIrradiationThreshold).ToList();

        var expectedKwh = daytime.Sum(r => r.ExpectedKw);
        var actualKwh = daytime.Sum(r => r.ActualKw);

        var usable = new List<(double Pr, double ExpectedKw)>();
        int outageCount = 0;
        int suspectCount = 0;

        foreach (var r in daytime)
        {
            // Outage: inverter off during sunlight — not a dirty panel.
            if (r.ExpectedKw > 0 && r.ActualKw <= LossPolicy.OutagePowerThreshold)
            {
                outageCount++;
                continue;
            }

            var expected = r.ExpectedKw > 0 ? r.ExpectedKw : 1.0;
            var pr = Math.Clamp(r.ActualKw / expected, 0.0, 1.5);

            // Critical underperformance band — a broken sensor, not dirt.
            if (pr < LossPolicy.WarningPerformanceRatio)
            {
                suspectCount++;
                continue;
            }

            usable.Add((pr, Math.Max(expected, 0.0)));
        }

        double meanPr;
        if (usable.Count == 0)
        {
            meanPr = 1.0; // no usable data → treat as healthy, soiling 0
        }
        else
        {
            var weightSum = usable.Sum(u => u.ExpectedKw);
            meanPr = weightSum > 0
                ? usable.Sum(u => u.Pr * u.ExpectedKw) / weightSum
                : usable.Average(u => u.Pr);
        }

        var soilingRatio = Math.Clamp(1.0 - meanPr, 0.0, 1.0);
        var cloudCoverPenalty = daytime.Count == 0
            ? 0.0
            : Math.Clamp(daytime.Count(r => r.CloudCover >= CloudCoverPenaltyThreshold) / (double)daytime.Count, 0.0, 1.0);
        var outagePenalty = daytime.Count == 0
            ? 0.0
            : Math.Clamp(outageCount / (double)daytime.Count, 0.0, 1.0);
        var confidence = Math.Min(1.0, daytime.Count / (double)DaytimeReadingsPerDay)
            * (1.0 - cloudCoverPenalty)
            * (1.0 - outagePenalty);

        return new SoilingDayResult(
            date,
            readings.Count,
            daytime.Count,
            outageCount,
            suspectCount,
            expectedKwh,
            actualKwh,
            meanPr,
            soilingRatio,
            confidence,
            suspectCount > 0 || outageCount > 0);
    }
}

public sealed record SoilingReading(
    DateTime Timestamp,
    double Irradiation,
    double ActualKw,
    double ExpectedKw,
    double CloudCover);

public sealed record SoilingDayResult(
    DateOnly Date,
    int Readings,
    int DaytimeReadings,
    int OutageReadings,
    int SuspectReadings,
    double ExpectedKwh,
    double ActualKwh,
    double Pr,
    double SoilingRatio,
    double Confidence,
    bool Suspect);
