using SolarX.Domain.Identity;

namespace SolarX.Application.Abstractions;

public interface IWorkspaceRepository
{
    Task AddAsync(Workspace workspace, CancellationToken cancellationToken = default);

    Task AddMemberAsync(WorkspaceMember member, CancellationToken cancellationToken = default);

    Task<WorkspaceMember?> FindFirstMembershipAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}
