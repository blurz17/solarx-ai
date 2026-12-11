using SolarX.Application.Abstractions;
using SolarX.Application.Common;

namespace SolarX.Application.Analytics;

/// <summary>
/// Query for box-plot quartiles (P4-06).
/// </summary>
public sealed record GetQuartilesQuery(
    Guid UserId,
    DateOnly From,
    DateOnly To,
    IReadOnlyList<string> Features,
    string? PlantId);

/// <summary>
/// Box-plot statistics for one feature: min, q1, median, q3, max and outliers.
/// Quartiles are computed in PostgreSQL with <c>percentile_cont</c>.
/// </summary>
public sealed record QuartileDto(
    string Feature,
    double Min,
    double WhiskerMin,
    double Q1,
    double Median,
    double Q3,
    double WhiskerMax,
    double Max,
    IReadOnlyList<double> Outliers);

public sealed class GetQuartilesHandler(
    IReadingRepository readings,
    IWorkspaceRepository workspaces)
{
    private static readonly IReadOnlyDictionary<string, string> FeatureExpressions = new Dictionary<string, string>
    {
        ["irradiation"] = "r.\"irradiation\"",
        ["moduleTemperature"] = "r.\"module_temperature\"",
        ["ambientTemperature"] = "r.\"ambient_temperature\"",
        ["relativeHumidity"] = "r.\"relative_humidity\"",
        ["tempDiff"] = "r.\"module_temperature\" - r.\"ambient_temperature\"",
        ["cloudCover"] = "r.\"cloud_cover\"",
        ["windSpeed"] = "r.\"wind_speed\"",
    };

    public async Task<Result<IReadOnlyList<QuartileDto>>> HandleAsync(
        GetQuartilesQuery query,
        CancellationToken cancellationToken = default)
    {
        var unknown = query.Features
            .Where(f => !FeatureExpressions.ContainsKey(f))
            .ToList();
        if (unknown.Count > 0)
        {
            var allowed = string.Join(", ", FeatureExpressions.Keys);
            return Result<IReadOnlyList<QuartileDto>>.Fail(
                Error.BadRequest($"Unknown feature(s): {string.Join(", ", unknown)}. Allowed features: {allowed}."));
        }

        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<IReadOnlyList<QuartileDto>>.Fail(Error.NotFound("Workspace not found for the current user."));
        }

        var series = await readings.FindQuartilesAsync(
            workspaceId.Value, query.From, query.To, query.Features, query.PlantId, cancellationToken);

        return Result<IReadOnlyList<QuartileDto>>.Ok(series);
    }
}
