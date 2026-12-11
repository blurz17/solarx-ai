namespace SolarX.Domain.Loss;

/// <summary>
/// Weather-adjusted loss rules. All thresholds live here so they can be unit tested
/// independently of HTTP, CSV parsing or model inference.
/// </summary>
public static class LossPolicy
{
    public const double StandbyIrradiationThreshold = 0.05;
    public const double StandbyExpectedPowerThreshold = 15.0;
    public const double OutagePowerThreshold = 1.0;
    public const double HealthyPerformanceRatio = 0.90;
    public const double WarningPerformanceRatio = 0.78;
    public const double ThermalBuiltupThreshold = 24.0;

    public static LossAssessment Assess(double actualKw, double expectedKw, double irradiation, double tempDiff)
    {
        var expected = Math.Round(expectedKw, 2);
        var actual = Math.Round(actualKw, 2);

        if (irradiation < StandbyIrradiationThreshold || expected < StandbyExpectedPowerThreshold)
        {
            return new LossAssessment(
                actual,
                expected,
                Math.Round(Math.Max(0.0, expected - actual), 2),
                0.0,
                1.0,
                LossStatus.Standby,
                "Sunlight is below inverter startup threshold (< 0.05 kW/m²).",
                "No action needed — run diagnostics during active daylight hours.");
        }

        var loss = expected - actual;
        var performanceRatio = actual / expected;
        var lossPercent = Math.Max(0.0, loss / expected * 100.0);

        if (actual <= OutagePowerThreshold)
        {
            return Create(
                actual,
                expected,
                loss,
                lossPercent,
                performanceRatio,
                LossStatus.CriticalOutage,
                "Inverter is producing ~0 AC power during active sunlight.",
                "Inspect inverter fault codes, AC/DC breakers, and grid connection immediately.");
        }

        if (performanceRatio >= HealthyPerformanceRatio)
        {
            return Create(
                actual,
                expected,
                loss,
                lossPercent,
                performanceRatio,
                LossStatus.Healthy,
                "Inverter output closely matches weather-adjusted expected performance.",
                "Continue routine monitoring — no maintenance required.");
        }

        if (performanceRatio >= WarningPerformanceRatio)
        {
            if (tempDiff > ThermalBuiltupThreshold)
            {
                return Create(
                    actual,
                    expected,
                    loss,
                    lossPercent,
                    performanceRatio,
                    LossStatus.Warning,
                    $"Moderate underperformance ({lossPercent:F1}% gap) with elevated panel heat buildup (+{tempDiff:F1} °C).",
                    "Check panel airflow/mounting clearance and schedule routine dust cleaning.");
            }

            return Create(
                actual,
                expected,
                loss,
                lossPercent,
                performanceRatio,
                LossStatus.Warning,
                $"Moderate underperformance ({lossPercent:F1}% gap) not explained by weather — typical of dust/soiling or partial shading.",
                "Schedule panel washing/cleaning and inspect nearby shading obstacles.");
        }

        return Create(
            actual,
            expected,
            loss,
            lossPercent,
            performanceRatio,
            LossStatus.CriticalUnderperformance,
            $"Severe production gap ({lossPercent:F1}% below expected output under current sunlight).",
            "Inspect DC string fuses, MPPT tracker, heavy soiling, or degraded PV modules.");
    }

    private static LossAssessment Create(
        double actual,
        double expected,
        double loss,
        double lossPercent,
        double performanceRatio,
        LossStatus status,
        string diagnosis,
        string recommendation) =>
        new(
            actual,
            expected,
            Math.Round(loss, 2),
            Math.Round(lossPercent, 1),
            Math.Round(performanceRatio, 3),
            status,
            diagnosis,
            recommendation);
}
