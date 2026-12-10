using SolarX.Application.Abstractions;
using SolarX.Application.Common;

namespace SolarX.Application.Analytics;

/// <summary>
/// Query for the distribution histogram (P4-05).
/// </summary>
public sealed record GetDistributionQuery(
    Guid UserId,
    DateOnly From,
    DateOnly To,
    string Feature,
    int Bins,
    string? PlantId);

/// <summary>
/// Application-level distribution result, mapped to the API contract by the
/// controller.
/// </summary>
public sealed record DistributionDto(
    string Feature,
    string Unit,
    IReadOnlyList<BinDto> Bins,
    StatsDto Stats);

public sealed record BinDto(double From, double To, int Count);

public sealed record StatsDto(double Min, double Max, double Mean, double Median, int Count);

public sealed class GetDistributionHandler(
    IReadingRepository readings,
    IWorkspaceRepository workspaces)
{
    private static readonly IReadOnlyDictionary<string, string> FeatureUnits = new Dictionary<string, string>
    {
        ["irradiation"] = "kW/m²",
        ["moduleTemperature"] = "°C",
        ["ambientTemperature"] = "°C",
        ["relativeHumidity"] = "%",
        ["cloudCover"] = "%",
        ["windSpeed"] = "m/s",
        ["hour"] = "hour",
    };

    private const int DefaultBins = 20;
    private const int MinBins = 5;
    private const int MaxBins = 100;

    public async Task<Result<DistributionDto>> HandleAsync(
        GetDistributionQuery query,
        CancellationToken cancellationToken = default)
    {
        if (!FeatureUnits.ContainsKey(query.Feature))
        {
            var allowed = string.Join(", ", FeatureUnits.Keys);
            return Result<DistributionDto>.Fail(
                Error.BadRequest($"Unknown feature '{query.Feature}'. Allowed features: {allowed}."));
        }

        var bins = Math.Clamp(query.Bins, MinBins, MaxBins);

        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<DistributionDto>.Fail(Error.NotFound("Workspace not found for the current user."));
        }

        var values = await readings.FindFeatureValuesAsync(
            workspaceId.Value, query.From, query.To, query.Feature, query.PlantId, cancellationToken);

        var unit = FeatureUnits[query.Feature];
        var dto = Build(values, query.Feature, unit, bins);
        return Result<DistributionDto>.Ok(dto);
    }

    private static DistributionDto Build(
        IReadOnlyList<double> values,
        string feature,
        string unit,
        int bins)
    {
        if (values.Count == 0)
        {
            return new DistributionDto(feature, unit, [], new StatsDto(0, 0, 0, 0, 0));
        }

        var min = values.Min();
        var max = values.Max();
        var mean = values.Average();
        var median = Median(values);

        var binWidth = max > min ? (max - min) / bins : 0.0;
        var binCounts = new int[bins];

        foreach (var value in values)
        {
            var index = binWidth > 0
                ? (int)Math.Floor((value - min) / binWidth)
                : 0;
            index = Math.Clamp(index, 0, bins - 1);
            binCounts[index]++;
        }

        var binList = new List<BinDto>(bins);
        for (var i = 0; i < bins; i++)
        {
            var from = min + i * binWidth;
            var to = i == bins - 1 ? max : from + binWidth;
            binList.Add(new BinDto(from, to, binCounts[i]));
        }

        return new DistributionDto(feature, unit, binList,
            new StatsDto(min, max, mean, median, values.Count));
    }

    private static double Median(IReadOnlyList<double> values)
    {
        var sorted = values.OrderBy(v => v).ToList();
        var count = sorted.Count;
        if (count % 2 == 1)
        {
            return sorted[count / 2];
        }

        return (sorted[count / 2 - 1] + sorted[count / 2]) / 2.0;
    }
}
