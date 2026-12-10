using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Predictions;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class PredictionRepository(SolarXDbContext dbContext) : IPredictionRepository
{
    public Task AddAsync(Prediction prediction, CancellationToken cancellationToken = default) =>
        dbContext.Predictions.AddAsync(prediction, cancellationToken).AsTask();

    public async Task<IReadOnlyList<Prediction>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default) =>
        await dbContext.Predictions
            .Where(prediction => prediction.WorkspaceId == workspaceId)
            .OrderByDescending(prediction => prediction.CreatedAt)
            .ToListAsync(cancellationToken);
}
