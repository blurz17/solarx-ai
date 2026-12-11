using SolarX.Domain.Audit;

namespace SolarX.Application.Abstractions;

public interface ICsvAuditReader
{
    Task<IReadOnlyList<AuditReading>> ReadAsync(Stream stream, CancellationToken cancellationToken = default);
}

public interface IDemoDatasetReader
{
    Task<Stream> OpenStreamAsync(CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AuditReading>> ReadAsync(CancellationToken cancellationToken = default);
}
