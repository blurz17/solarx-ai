namespace SolarX.Infrastructure.Ai;

public sealed class AiServiceOptions
{
    public string BaseUrl { get; set; } = "http://127.0.0.1:8001/";

    /// <summary>
    /// Per-attempt budget for a call to the Python inference service. The
    /// resilience pipeline applies this to every attempt, including the single
    /// retry. Kept configurable so tests can exercise the boundary quickly.
    /// </summary>
    public int TimeoutSeconds { get; set; } = 10;
}
