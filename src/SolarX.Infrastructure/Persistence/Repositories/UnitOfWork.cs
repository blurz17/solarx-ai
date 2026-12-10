using SolarX.Application.Abstractions;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class UnitOfWork(SolarXDbContext dbContext) : IUnitOfWork
{
    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);
}
