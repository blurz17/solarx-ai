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

    public Task AddAsync(Audit audit, CancellationToken cancellationToken = default) =>
        dbContext.Audits.AddAsync(audit, cancellationToken).AsTask();
}
