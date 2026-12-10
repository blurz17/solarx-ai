namespace SolarX.Domain.Loss;

/// <summary>
/// A stored loss assessment record (append-only history). Keeps the algorithm
/// used, the actual vs. expected power for model evaluation, and the
/// request/response payloads.
/// </summary>
public sealed class StoredLossAssessment
{
    public Guid Id { get; set; }

    public Guid? UserId { get; set; }

    public Guid? WorkspaceId { get; set; }

    public string Algorithm { get; set; } = string.Empty;

    /// <summary>Actual AC power (kW) supplied in the request.</summary>
    public double ActualKw { get; set; }

    /// <summary>Model-expected AC power (kW) returned in the response.</summary>
    public double ExpectedKw { get; set; }

    public string RequestPayload { get; set; } = string.Empty;

    public string ResponsePayload { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }
}
