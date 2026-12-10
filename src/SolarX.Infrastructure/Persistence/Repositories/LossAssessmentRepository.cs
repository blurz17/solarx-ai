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
}
