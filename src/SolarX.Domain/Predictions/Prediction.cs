namespace SolarX.Domain.Predictions;

/// <summary>
/// A stored prediction record (append-only history). Keeps the algorithm used
/// and the request/response payloads for later model evaluation.
/// </summary>
public sealed class Prediction
{
    public Guid Id { get; set; }

    public Guid? UserId { get; set; }

    public Guid? WorkspaceId { get; set; }

    public string Algorithm { get; set; } = string.Empty;

    public string RequestPayload { get; set; } = string.Empty;

    public string ResponsePayload { get; set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; set; }
}
