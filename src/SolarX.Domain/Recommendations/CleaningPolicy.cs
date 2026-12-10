using SolarX.Domain.Loss;

namespace SolarX.Domain.Recommendations;

/// <summary>
/// Cleaning recommendation policy (Phase 5).
///
/// Panels are ranked by cleaning need from their latest derived soiling ratio.
/// The soiling threshold that makes a panel "needs cleaning" is documented here
/// and exposed through <see cref="CleaningOptions"/> so it can be tuned from
/// configuration without changing code. The documented default is
/// <c>1 - LossPolicy.HealthyPerformanceRatio = 0.10</c>, i.e. a panel whose
/// soiling ratio is above 10 % is a candidate for cleaning.
///
/// Bands (applied in order):
///   urgent: soiling ratio &gt; urgent threshold, or days since last clean &gt; urgent days
///   soon:   soiling ratio &gt; soon threshold
///   monitor: soiling ratio &gt; monitor threshold
///   ok:     otherwise
///
/// The derived soiling ratio is a proxy ("derived from performance ratio,
/// weather-corrected"), not a sensor measurement; the priority score below is
/// likewise a proxy.
/// </summary>
public static class CleaningPolicy
{
    public const double NeedsCleaningSoilingRatioThreshold = 1.0 - LossPolicy.HealthyPerformanceRatio; // 0.10
    public const double UrgentSoilingRatioThreshold = 0.20;
    public const double SoonSoilingRatioThreshold = 0.10;
    public const double MonitorSoilingRatioThreshold = 0.05;
    public const int UrgentDaysSinceClean = 30;

    /// <summary>
    /// Nominal estimated daily yield (kWh) per panel, used as a proxy for the
    /// recoverable energy when a panel is cleaned. Replace with real inverter
    /// capacity / expected production when available.
    /// </summary>
    public const double NominalDailyKwhPerPanel = 8.0;

    /// <summary>
    /// Classifies a panel into a cleaning band. Pure function of the inputs so
    /// it can be unit tested independently of HTTP and EF Core.
    /// </summary>
    public static string ClassifyBand(
        double soilingRatio,
        int? daysSinceClean,
        double urgentRatio,
        double soonRatio,
        double monitorRatio,
        int urgentDays)
    {
        if (soilingRatio > urgentRatio || daysSinceClean is { } days && days > urgentDays)
        {
            return "urgent";
        }

        if (soilingRatio > soonRatio)
        {
            return "soon";
        }

        if (soilingRatio > monitorRatio)
        {
            return "monitor";
        }

        return "ok";
    }
}

/// <summary>
/// One cleaning acknowledgement: a panel was cleaned on <see cref="CleanedAt"/>.
/// Kept as the cleaning log and used to compute "days since last clean" for the
/// recommendation ranking.
/// </summary>
public sealed class PanelCleaningEvent
{
    public Guid Id { get; set; }

    public Guid WorkspaceId { get; set; }

    public Guid PanelId { get; set; }

    public DateOnly CleanedAt { get; set; }

    public string? Note { get; set; }

    public Guid? ByUserId { get; set; }

    public double SoilingRatioBefore { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
}
