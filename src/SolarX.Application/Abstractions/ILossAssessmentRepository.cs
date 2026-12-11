using SolarX.Domain.Loss;

namespace SolarX.Application.Abstractions;

/// <summary>
/// Stored loss assessment repository. Assessments are append-only history rows.
/// </summary>
public interface ILossAssessmentRepository
{
    Task AddAsync(StoredLossAssessment assessment, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<StoredLossAssessment>> FindByWorkspaceAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<StoredLossAssessment>> FindByWorkspaceAndDateRangeAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken = default);
}
