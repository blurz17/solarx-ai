namespace SolarX.Domain.Loss;

public enum LossStatus
{
    Healthy,
    Warning,
    Critical,
    CriticalOutage,
    CriticalUnderperformance,
    Standby,
}

public static class LossStatusExtensions
{
    public static string ToCode(this LossStatus status) => status switch
    {
        LossStatus.Healthy => "HEALTHY",
        LossStatus.Warning => "WARNING",
        LossStatus.Critical => "CRITICAL",
        LossStatus.CriticalOutage => "CRITICAL_OUTAGE",
        LossStatus.CriticalUnderperformance => "CRITICAL_UNDERPERFORMANCE",
        LossStatus.Standby => "STANDBY",
        _ => "UNKNOWN",
    };

    public static string ToLabel(this LossStatus status) => status switch
    {
        LossStatus.Healthy => "Healthy",
        LossStatus.Warning => "Warning (soiling / thermal)",
        LossStatus.Critical => "Critical",
        LossStatus.CriticalOutage => "Critical outage",
        LossStatus.CriticalUnderperformance => "Critical underperformance",
        LossStatus.Standby => "Standby (low sun)",
        _ => "Unknown",
    };
}
