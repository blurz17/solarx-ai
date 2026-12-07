using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Audit;

namespace SolarX.Application.Audits;

public sealed record DemoAuditQuery(string? Algorithm, string? PlantId);

public sealed class DemoAuditHandler(
    IDemoDatasetReader demoDatasetReader,
    FleetAuditRunner auditRunner)
{
    public async Task<Result<FleetAudit>> HandleAsync(
        DemoAuditQuery query,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<AuditReading> readings;
        try
        {
            readings = await demoDatasetReader.ReadAsync(cancellationToken);
        }
        catch (FileNotFoundException)
        {
            return Result<FleetAudit>.Fail(Error.NotFound("The bundled demo dataset could not be found."));
        }

        return await auditRunner.RunAsync(readings, query.Algorithm, query.PlantId, cancellationToken);
    }
}

public sealed record CsvAuditCommand(Stream Content, string? Algorithm);

public sealed class CsvAuditHandler(
    ICsvAuditReader csvAuditReader,
    FleetAuditRunner auditRunner)
{
    public async Task<Result<FleetAudit>> HandleAsync(
        CsvAuditCommand command,
        CancellationToken cancellationToken = default)
    {
        IReadOnlyList<AuditReading> readings;
        try
        {
            readings = await csvAuditReader.ReadAsync(command.Content, cancellationToken);
        }
        catch (CsvAuditFormatException exception)
        {
            return Result<FleetAudit>.Fail(Error.BadRequest($"CSV audit error: {exception.Message}"));
        }

        return await auditRunner.RunAsync(readings, command.Algorithm, plantId: null, cancellationToken);
    }
}
