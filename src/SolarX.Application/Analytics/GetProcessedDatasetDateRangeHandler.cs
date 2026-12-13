using SolarX.Application.Abstractions;
using SolarX.Application.Common;

namespace SolarX.Application.Analytics;

public sealed record ProcessedDatasetDateRangeDto(DateOnly? From, DateOnly? To);

/// <summary>
/// Finds the overall date span represented by readings from processed datasets
/// in the authenticated user's workspace.
/// </summary>
public sealed class GetProcessedDatasetDateRangeHandler(
    IReadingRepository readings,
    IWorkspaceRepository workspaces)
{
    public async Task<Result<ProcessedDatasetDateRangeDto>> HandleAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(userId, cancellationToken);
        if (membership is null)
        {
            return Result<ProcessedDatasetDateRangeDto>.Fail(Error.NotFound("Workspace not found for the current user."));
        }

        var (from, to) = await readings.FindProcessedDatasetDateRangeAsync(membership.WorkspaceId, cancellationToken);
        return Result<ProcessedDatasetDateRangeDto>.Ok(new ProcessedDatasetDateRangeDto(from, to));
    }
}
