using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Audit;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class AuditRepository(SolarXDbContext dbContext) : IAuditRepository
{
    public Task<Audit?> FindByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default) =>
        dbContext.Audits.SingleOrDefaultAsync(audit => audit.Id == id, cancellationToken);

    public async Task<IReadOnlyList<Audit>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default) =>
        await dbContext.Audits
            .Where(audit => audit.WorkspaceId == workspaceId)
            .OrderByDescending(audit => audit.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task AddAsync(
        Audit audit,
        IReadOnlyList<AuditInverter> inverters,
        IReadOnlyList<AuditDailyTrend> trends,
        CancellationToken cancellationToken = default)
    {
        await dbContext.Audits.AddAsync(audit, cancellationToken);

        foreach (var inverter in inverters)
        {
            await dbContext.AuditInverters.AddAsync(inverter, cancellationToken);
        }

        foreach (var trend in trends)
        {
            await dbContext.AuditDailyTrends.AddAsync(trend, cancellationToken);
        }
    }
}
