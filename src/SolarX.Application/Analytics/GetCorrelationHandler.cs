using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Readings;

namespace SolarX.Application.Analytics;

/// <summary>
/// Query for the Pearson correlation matrix (P4-07).
/// </summary>
public sealed record GetCorrelationQuery(
    Guid UserId,
    DateOnly From,
    DateOnly To,
    IReadOnlyList<string> Features,
    string? PlantId);

/// <summary>
/// Application-level correlation matrix, mapped to the API contract by the
/// controller. Symmetric with a 1.0 diagonal.
/// </summary>
public sealed record CorrelationMatrixDto(
    IReadOnlyList<string> Features,
    IReadOnlyList<IReadOnlyList<double>> Matrix);

public sealed class GetCorrelationHandler(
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

    public async Task<Result<CorrelationMatrixDto>> HandleAsync(
        GetCorrelationQuery query,
        CancellationToken cancellationToken = default)
    {
        var unknown = query.Features
            .Where(f => !FeatureSelectors.ContainsKey(f))
            .ToList();
        if (unknown.Count > 0)
        {
            var allowed = string.Join(", ", FeatureSelectors.Keys);
            return Result<CorrelationMatrixDto>.Fail(
                Error.BadRequest($"Unknown feature(s): {string.Join(", ", unknown)}. Allowed features: {allowed}."));
        }

        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<CorrelationMatrixDto>.Fail(Error.NotFound("Workspace not found for the current user."));
        }

        var rows = await readings.FindByWorkspaceAndTimeRangeAsync(
            workspaceId.Value, query.From, query.To, query.PlantId, cancellationToken);

        var features = query.Features.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var matrix = new double[features.Count][];
        for (var i = 0; i < features.Count; i++)
        {
            matrix[i] = new double[features.Count];
            matrix[i][i] = 1.0; // diagonal
        }

        // Pre-compute each feature's values once (aligned to the same row order).
        var valuesByFeature = features
            .Select(f => rows.Select(FeatureSelectors[f]).ToList())
            .ToList();

        for (var i = 0; i < features.Count; i++)
        {
            for (var j = i + 1; j < features.Count; j++)
            {
                var correlation = Pearson(valuesByFeature[i], valuesByFeature[j]);
                matrix[i][j] = correlation;
                matrix[j][i] = correlation; // symmetric
            }
        }

        return Result<CorrelationMatrixDto>.Ok(new CorrelationMatrixDto(features, matrix));
    }

    private static double Pearson(IReadOnlyList<double> x, IReadOnlyList<double> y)
    {
        var n = Math.Min(x.Count, y.Count);
        if (n == 0)
        {
            return 0.0;
        }

        var count = 0;
        var meanX = 0.0;
        var meanY = 0.0;
        var sumSquaresX = 0.0;
        var sumSquaresY = 0.0;
        var coMoment = 0.0;

        for (var i = 0; i < n; i++)
        {
            var xi = x[i];
            var yi = y[i];
            if (!double.IsFinite(xi) || !double.IsFinite(yi))
            {
                continue;
            }

            count++;
            var deltaX = xi - meanX;
            var deltaY = yi - meanY;
            meanX += deltaX / count;
            meanY += deltaY / count;
            sumSquaresX += deltaX * (xi - meanX);
            sumSquaresY += deltaY * (yi - meanY);
            coMoment += deltaX * (yi - meanY);
        }

        var denominator = Math.Sqrt(sumSquaresX) * Math.Sqrt(sumSquaresY);
        return denominator <= 0.0 || !double.IsFinite(denominator)
            ? 0.0
            : Math.Clamp(coMoment / denominator, -1.0, 1.0);
    }
}
