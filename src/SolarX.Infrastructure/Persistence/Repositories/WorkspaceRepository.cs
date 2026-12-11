using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class WorkspaceRepository(SolarXDbContext dbContext) : IWorkspaceRepository
{
    public async Task AddAsync(Workspace workspace, CancellationToken cancellationToken = default) =>
        await dbContext.Workspaces.AddAsync(workspace, cancellationToken);

    public async Task AddMemberAsync(WorkspaceMember member, CancellationToken cancellationToken = default) =>
        await dbContext.WorkspaceMembers.AddAsync(member, cancellationToken);

    public Task<WorkspaceMember?> FindFirstMembershipAsync(
        Guid userId,
        CancellationToken cancellationToken = default) =>
        dbContext.WorkspaceMembers
            .Include(member => member.Workspace)
            .FirstOrDefaultAsync(
                member => member.UserId == userId,
                cancellationToken);
}
