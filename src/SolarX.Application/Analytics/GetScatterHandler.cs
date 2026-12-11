using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Readings;

namespace SolarX.Application.Analytics;

/// <summary>
/// Query for down-sampled scatter points (P4-08).
/// </summary>
public sealed record GetScatterQuery(
    Guid UserId,
    DateOnly From,
    DateOnly To,
    string X,
    string Y,
    int MaxPoints,
    string? PlantId);

/// <summary>
/// One scatter point. Sampling is deterministic (stride) so the same request
/// always returns the same points; the frontend must not assume randomness.
/// </summary>
public sealed record ScatterPointDto(
    double X,
    double Y,
    string PanelId,
    string Timestamp);

/// <summary>
/// Application-level scatter result, mapped to the API contract by the
/// controller.
/// </summary>
public sealed record ScatterDto(
    string X,
    string Y,
    int TotalPoints,
    bool Sampled,
    IReadOnlyList<ScatterPointDto> Points);

public sealed class GetScatterHandler(
    IReadingRepository readings,
    IWorkspaceRepository workspaces)
{
    private static readonly IReadOnlyDictionary<string, Func<Reading, double>> FeatureSelectors =
        new Dictionary<string, Func<Reading, double>>
        {
            ["irradiation"] = r => r.Irradiation,
            ["moduleTemperature"] = r => r.ModuleTemperature,
            ["ambientTemperature"] = r => r.AmbientTemperature,
            ["relativeHumidity"] = r => r.RelativeHumidity,
            ["tempDiff"] = r => r.ModuleTemperature - r.AmbientTemperature,
            ["cloudCover"] = r => r.CloudCover,
            ["windSpeed"] = r => r.WindSpeed,
            ["acPower"] = r => r.AcPowerKw,
        };

    private const int DefaultMaxPoints = 1000;
    private const int MinMaxPoints = 50;
    private const int MaxMaxPoints = 5000;

    public async Task<Result<ScatterDto>> HandleAsync(
        GetScatterQuery query,
        CancellationToken cancellationToken = default)
    {
        if (!FeatureSelectors.ContainsKey(query.X))
        {
            var allowed = string.Join(", ", FeatureSelectors.Keys);
            return Result<ScatterDto>.Fail(
                Error.BadRequest($"Unknown x feature '{query.X}'. Allowed features: {allowed}."));
        }

        if (!FeatureSelectors.ContainsKey(query.Y))
        {
            var allowed = string.Join(", ", FeatureSelectors.Keys);
            return Result<ScatterDto>.Fail(
                Error.BadRequest($"Unknown y feature '{query.Y}'. Allowed features: {allowed}."));
        }

        var maxPoints = Math.Clamp(query.MaxPoints, MinMaxPoints, MaxMaxPoints);

        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<ScatterDto>.Fail(Error.NotFound("Workspace not found for the current user."));
        }

        var rows = await readings.FindByWorkspaceAndTimeRangeAsync(
            workspaceId.Value, query.From, query.To, query.PlantId, cancellationToken);

        var totalPoints = rows.Count;
        var sampled = totalPoints > maxPoints;

        var stride = sampled ? (int)Math.Ceiling(totalPoints / (double)maxPoints) : 1;
        var selected = sampled
            ? rows.Where((_, index) => index % stride == 0).Take(maxPoints).ToList()
            : rows;

        var getX = FeatureSelectors[query.X];
        var getY = FeatureSelectors[query.Y];

        var points = selected
            .Select(r => new ScatterPointDto(
                getX(r),
                getY(r),
                r.SourceKey,
                r.Timestamp.ToString("yyyy-MM-ddTHH:mm:ss.fffZ")))
            .ToList();

        return Result<ScatterDto>.Ok(new ScatterDto(query.X, query.Y, totalPoints, sampled, points));
    }
}
