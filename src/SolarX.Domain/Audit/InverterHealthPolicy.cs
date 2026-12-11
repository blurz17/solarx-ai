namespace SolarX.Domain.Audit;

public enum InverterStatus
{
    Healthy,
    Warning,
    Critical,
}

public static class InverterStatusExtensions
{
    public static string ToCode(this InverterStatus status) => status switch
    {
        InverterStatus.Healthy => "HEALTHY",
        InverterStatus.Warning => "WARNING",
        InverterStatus.Critical => "CRITICAL",
        _ => "UNKNOWN",
    };

    public static string ToLabel(this InverterStatus status) => status switch
    {
        InverterStatus.Healthy => "Healthy",
        InverterStatus.Warning => "Warning",
        InverterStatus.Critical => "Critical",
        _ => "Unknown",
    };
}

/// <summary>
/// Fleet-level inverter health thresholds.
/// </summary>
public static class InverterHealthPolicy
{
    public const double CriticalPerformanceRatio = 0.80;
    public const double WarningPerformanceRatio = 0.90;
    public const int CriticalOutageCount = 15;
    public const int WarningOutageCount = 5;

    public static InverterStatus Classify(double performanceRatio, int outageCount)
    {
        if (performanceRatio < CriticalPerformanceRatio || outageCount >= CriticalOutageCount)
        {
            return InverterStatus.Critical;
        }

        if (performanceRatio < WarningPerformanceRatio || outageCount >= WarningOutageCount)
        {
            return InverterStatus.Warning;
        }

        return InverterStatus.Healthy;
    }

    public static string RecommendationFor(InverterStatus status) => status switch
    {
        InverterStatus.Critical => "Inspect inverter fault logs, string fuses & heavy soiling",
        InverterStatus.Warning => "Schedule panel cleaning (dust/soiling) & check shading",
        _ => "Operating normally",
    };
}
