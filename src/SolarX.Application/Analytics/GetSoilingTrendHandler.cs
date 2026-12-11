using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Soiling;

namespace SolarX.Application.Analytics;

/// <summary>
/// Query for the soiling trend chart (P4-04).
/// </summary>
public sealed record GetSoilingTrendQuery(
    Guid UserId,
    DateOnly From,
    DateOnly To,
    string? Granularity,
    string? PanelId,
    string? PlantId);

/// <summary>
/// One point on the soiling-trend chart.
/// </summary>
public sealed record TrendPoint(
    DateOnly Date,
    double? AverageSoilingRatio,
    double? P90SoilingRatio,
    int PanelsRequiringCleaning,
    double Confidence);

/// <summary>
/// Application-level soiling trend, mapped to the API contract by the controller.
/// </summary>
public sealed record SoilingTrendDto(
    string Granularity,
    IReadOnlyList<TrendPoint> Points);

public sealed class GetSoilingTrendHandler(
    IDailyPanelSoilingRepository soilingRepository,
    IWorkspaceRepository workspaces)
{
    public async Task<Result<SoilingTrendDto>> HandleAsync(
        GetSoilingTrendQuery query,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<SoilingTrendDto>.Fail(Error.NotFound("Workspace not found for the current user."));
        }

        var granularity = string.Equals(query.Granularity, "week", StringComparison.OrdinalIgnoreCase)
            ? "week"
            : "day";

        var points = await soilingRepository.FindTrendAsync(
            workspaceId.Value, query.From, query.To, granularity, query.PlantId, cancellationToken);

        return Result<SoilingTrendDto>.Ok(new SoilingTrendDto(granularity, points));
    }
}
