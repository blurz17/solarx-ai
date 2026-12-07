using SolarX.Domain.Audit;

namespace SolarX.Application.Abstractions;

public interface ICsvAuditReader
{
    Task<IReadOnlyList<AuditReading>> ReadAsync(Stream stream, CancellationToken cancellationToken = default);
}

public interface IDemoDatasetReader
{
    Task<IReadOnlyList<AuditReading>> ReadAsync(CancellationToken cancellationToken = default);
}
