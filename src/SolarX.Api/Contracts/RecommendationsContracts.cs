namespace SolarX.Api.Contracts;

/// <summary>
/// GET /api/v2/recommendations/cleaning (P5-02).
/// </summary>
public sealed record CleaningRecommendationsResponse(
    string GeneratedAt,
    CleaningRecommendationsSummaryResponse Summary,
    IReadOnlyList<CleaningRecommendationResponse> Items);

public sealed record CleaningRecommendationsSummaryResponse(
    int Urgent,
    int Soon,
    int Monitor,
    int Ok,
    double TotalRecoverableKwh);

public sealed record CleaningRecommendationResponse(
    string PanelId,
    string InverterKey,
    string PlantName,
    double SoilingRatio,
    double LossPercent,
    double Trend,
    double Priority,
    string Band,
    string Reason,
    double RecoverableKwh,
    double? EstimatedSaving,
    string? Currency,
    string? LastCleanedAt,
    double Confidence);

/// <summary>
/// POST /api/v2/recommendations/cleaning/{panelId}/acknowledge (P5-03).
/// </summary>
public sealed record AcknowledgeCleaningRequest(string? CleanedAt, string? Note);

public sealed record AcknowledgeCleaningResponse(string PanelId, string LastCleanedAt);

/// <summary>
/// GET /api/v2/recommendations/cleaning/history (P5-04).
/// </summary>
public sealed record CleaningHistoryResponse(IReadOnlyList<CleaningHistoryItemResponse> Items);

public sealed record CleaningHistoryItemResponse(
    string PanelId,
    string CleanedAt,
    string? Note,
    string? By,
    double? SoilingRatioBefore);
