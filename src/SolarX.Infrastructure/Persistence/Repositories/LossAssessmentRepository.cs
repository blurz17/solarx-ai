using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Loss;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class LossAssessmentRepository(SolarXDbContext dbContext) : ILossAssessmentRepository
{
    public Task AddAsync(
        StoredLossAssessment assessment,
        CancellationToken cancellationToken = default) =>
        dbContext.LossAssessments.AddAsync(assessment, cancellationToken).AsTask();

    public async Task<IReadOnlyList<StoredLossAssessment>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default) =>
        await dbContext.LossAssessments
            .Where(assessment => assessment.WorkspaceId == workspaceId)
            .OrderByDescending(assessment => assessment.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<StoredLossAssessment>> FindByWorkspaceAndDateRangeAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken = default)
    {
        var fromAt = new DateTimeOffset(from.Year, from.Month, from.Day, 0, 0, 0, TimeSpan.Zero);
        var toAt = new DateTimeOffset(to.Year, to.Month, to.Day, 23, 59, 59, 999, TimeSpan.Zero);
        return await dbContext.LossAssessments
            .Where(assessment =>
                assessment.WorkspaceId == workspaceId
                && assessment.CreatedAt >= fromAt
                && assessment.CreatedAt <= toAt)
            .OrderByDescending(assessment => assessment.CreatedAt)
            .ToListAsync(cancellationToken);
    }
}
