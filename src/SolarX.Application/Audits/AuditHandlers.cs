using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Audit;

namespace SolarX.Application.Audits;

public sealed record DemoAuditQuery(
    string? Algorithm,
    string? PlantId,
    Guid? WorkspaceId = null,
    Guid? UserId = null);

public sealed class DemoAuditHandler(
    IDemoDatasetReader demoDatasetReader,
    FleetAuditRunner auditRunner,
    IAuditRepository auditRepository,
    IUnitOfWork unitOfWork)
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

        var result = await auditRunner.RunAsync(readings, query.Algorithm, query.PlantId, cancellationToken);
        if (!result.IsSuccess)
        {
            return result;
        }

        await AuditPersistence.PersistAsync(
            query.WorkspaceId,
            query.UserId,
            result.Value,
            auditRepository,
            unitOfWork,
            cancellationToken);
        return result;
    }
}

public sealed record CsvAuditCommand(
    Stream Content,
    string? Algorithm,
    Guid? WorkspaceId = null,
    Guid? UserId = null);

public sealed class CsvAuditHandler(
    ICsvAuditReader csvAuditReader,
    FleetAuditRunner auditRunner,
    IAuditRepository auditRepository,
    IUnitOfWork unitOfWork)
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

        var result = await auditRunner.RunAsync(readings, command.Algorithm, plantId: null, cancellationToken);
        if (!result.IsSuccess)
        {
            return result;
        }

        await AuditPersistence.PersistAsync(
            command.WorkspaceId,
            command.UserId,
            result.Value,
            auditRepository,
            unitOfWork,
            cancellationToken);
        return result;
    }
}

internal static class AuditPersistence
{
    internal static async Task PersistAsync(
        Guid? workspaceId,
        Guid? userId,
        FleetAudit audit,
        IAuditRepository auditRepository,
        IUnitOfWork unitOfWork,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;

        var auditEntity = new Audit
        {
            Id = Guid.NewGuid(),
            WorkspaceId = workspaceId,
            DatasetId = null,
            Algorithm = audit.Algorithm.Id,
            CreatedAt = now,
            CreatedByUserId = userId,
        };

        var inverters = audit.Inverters.Select(inverter => new AuditInverter
        {
            Id = Guid.NewGuid(),
            AuditId = auditEntity.Id,
            PlantId = inverter.PlantId,
            SourceKey = inverter.SourceKey,
            Readings = inverter.Readings,
            ActualKw = inverter.ActualKw,
            ExpectedKw = inverter.ExpectedKw,
            LossKw = inverter.LossKw,
            PerformanceRatio = inverter.PerformanceRatio,
            OutageCount = inverter.OutageCount,
            Status = inverter.Status.ToString(),
            Recommendation = inverter.Recommendation,
            CreatedAt = now,
            CreatedByUserId = userId,
        }).ToList();

        var trends = audit.DailyTrend.Select(trend => new AuditDailyTrend
        {
            Id = Guid.NewGuid(),
            AuditId = auditEntity.Id,
            Date = DateOnly.Parse(trend.Date),
            ActualKw = trend.ActualKw,
            ExpectedKw = trend.ExpectedKw,
            LossKw = trend.LossKw,
            PerformanceRatio = trend.PerformanceRatio,
            CreatedAt = now,
            CreatedByUserId = userId,
        }).ToList();

        await auditRepository.AddAsync(auditEntity, inverters, trends, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
