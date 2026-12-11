using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Identity;
using SolarX.Domain.Models;
using SolarX.Domain.Prediction;

namespace SolarX.Application.Models;

/// <summary>
/// Query for the configured model of the current workspace (P6-01).
/// </summary>
public sealed record GetWorkspaceModelQuery(Guid UserId);

public sealed record WorkspaceModelDto(
    string ActiveModelId,
    bool Configured,
    string? UpdatedAt);

/// <summary>
/// The configured model lives in <see cref="WorkspaceSetting"/> under the
/// <c>activeModel</c> key. When nothing is configured the active model falls
/// back to <see cref="ModelCatalog.DefaultAlgorithmId"/> and <c>configured</c>
/// is <c>false</c>.
/// </summary>
public sealed class GetWorkspaceModelHandler(
    IWorkspaceRepository workspaces,
    IWorkspaceSettingRepository workspaceSettings)
{
    private const string ActiveModelKey = "activeModel";

    public async Task<Result<WorkspaceModelDto>> HandleAsync(
        GetWorkspaceModelQuery query,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<WorkspaceModelDto>.Fail(
                Error.NotFound("Workspace not found for the current user."));
        }

        var setting = await workspaceSettings.FindByWorkspaceAndKeyAsync(
            workspaceId.Value, ActiveModelKey, cancellationToken);
        if (setting is null)
        {
            return Result<WorkspaceModelDto>.Ok(
                new WorkspaceModelDto(ModelCatalog.DefaultAlgorithmId, false, null));
        }

        return Result<WorkspaceModelDto>.Ok(
            new WorkspaceModelDto(setting.SettingValue, true, setting.UpdatedAt.ToString("o")));
    }
}

/// <summary>
/// Command for setting the configured model of the current workspace (P6-01).
/// </summary>
public sealed record SetWorkspaceModelCommand(Guid UserId, string? ModelId);

public sealed class SetWorkspaceModelHandler(
    IWorkspaceRepository workspaces,
    IWorkspaceSettingRepository workspaceSettings,
    IClock clock,
    IUnitOfWork unitOfWork)
{
    private const string ActiveModelKey = "activeModel";

    public async Task<Result<WorkspaceModelDto>> HandleAsync(
        SetWorkspaceModelCommand query,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<WorkspaceModelDto>.Fail(
                Error.NotFound("Workspace not found for the current user."));
        }

        var modelId = query.ModelId?.Trim();
        if (string.IsNullOrEmpty(modelId))
        {
            return Result<WorkspaceModelDto>.Fail(
                Error.BadRequest("modelId is required."));
        }

        var model = ModelCatalog.FindById(modelId);
        if (model is null)
        {
            var valid = string.Join(", ", ModelCatalog.All.Select(m => m.Id));
            return Result<WorkspaceModelDto>.Fail(
                new Error("unknown_model", $"Unknown model id '{modelId}'. Valid ids: {valid}."));
        }

        var now = clock.UtcNow;
        var setting = new WorkspaceSetting
        {
            Id = Guid.NewGuid(),
            WorkspaceId = workspaceId.Value,
            SettingKey = ActiveModelKey,
            SettingValue = model.Id,
            UpdatedAt = now,
            CreatedAt = now,
            CreatedByUserId = query.UserId,
        };

        await workspaceSettings.AddOrUpdateAsync(setting, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        return Result<WorkspaceModelDto>.Ok(
            new WorkspaceModelDto(model.Id, true, now.ToString("o")));
    }
}

/// <summary>
/// Query for the workspace's own model evaluation (P6-03).
/// </summary>
public sealed record GetWorkspaceEvaluationQuery(
    Guid UserId,
    DateOnly From,
    DateOnly To);

public sealed record EvaluationDatasetDto(
    string DatasetId,
    int Rows,
    string From,
    string To);

public sealed record EvaluationMetricsDto(
    double? Mae,
    double? Rmse,
    double? R2,
    double? Mape,
    int Samples);

public sealed record EvaluationBenchmarkDto(
    string Algorithm,
    string Name,
    bool IsWinner,
    bool IsActive,
    double TestMae,
    double TestR2);

public sealed record EvaluationDto(
    string ActiveModelId,
    EvaluationDatasetDto? Dataset,
    EvaluationMetricsDto? Metrics,
    IReadOnlyList<EvaluationBenchmarkDto> Benchmarks,
    IReadOnlyList<FeatureImportance> FeatureImportances);

/// <summary>
/// Evaluation metrics for the workspace's own processed dataset, computed over
/// stored loss assessments (model expected vs. actual) within the requested
/// date range. Benchmarks and feature importances are the static catalogue
/// values from <see cref="ModelRegistry"/>.
/// </summary>
public sealed class GetWorkspaceEvaluationHandler(
    IWorkspaceRepository workspaces,
    IWorkspaceSettingRepository workspaceSettings,
    IDatasetRepository datasets,
    ILossAssessmentRepository lossAssessments)
{
    private const string ActiveModelKey = "activeModel";

    public async Task<Result<EvaluationDto>> HandleAsync(
        GetWorkspaceEvaluationQuery query,
        CancellationToken cancellationToken = default)
    {
        var membership = await workspaces.FindFirstMembershipAsync(query.UserId, cancellationToken);
        var workspaceId = membership?.WorkspaceId;
        if (workspaceId is null)
        {
            return Result<EvaluationDto>.Fail(
                Error.NotFound("Workspace not found for the current user."));
        }

        var activeSetting = await workspaceSettings.FindByWorkspaceAndKeyAsync(
            workspaceId.Value, ActiveModelKey, cancellationToken);
        var activeModelId = activeSetting?.SettingValue ?? ModelCatalog.DefaultAlgorithmId;

        var dataset = await FindLatestProcessedDatasetAsync(workspaceId.Value, cancellationToken);
        var metrics = await ComputeMetricsAsync(workspaceId.Value, query.From, query.To, cancellationToken);

        var benchmarks = ModelRegistry.Benchmarks
            .Select(b => new EvaluationBenchmarkDto(
                b.Algorithm,
                b.Name,
                b.IsWinner,
                string.Equals(b.Algorithm, activeModelId, StringComparison.OrdinalIgnoreCase),
                b.TestMae,
                b.TestR2))
            .ToList();

        return Result<EvaluationDto>.Ok(new EvaluationDto(
            activeModelId,
            dataset,
            metrics,
            benchmarks,
            ModelRegistry.FeatureImportances));
    }

    private async Task<EvaluationDatasetDto?> FindLatestProcessedDatasetAsync(
        Guid workspaceId,
        CancellationToken cancellationToken)
    {
        var workspaceDatasets = await datasets.FindByWorkspaceAsync(workspaceId, cancellationToken);
        var latest = workspaceDatasets
            .Where(d => string.Equals(d.Status, "processed", StringComparison.OrdinalIgnoreCase)
                && d.ProcessedAt is not null)
            .OrderByDescending(d => d.ProcessedAt!.Value)
            .FirstOrDefault();

        if (latest is null)
        {
            return null;
        }

        var from = latest.CreatedAt.UtcDateTime.ToString("yyyy-MM-dd");
        var to = (latest.ProcessedAt ?? latest.CreatedAt).UtcDateTime.ToString("yyyy-MM-dd");
        return new EvaluationDatasetDto(latest.Id.ToString(), latest.RowCount, from, to);
    }

    private async Task<EvaluationMetricsDto?> ComputeMetricsAsync(
        Guid workspaceId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken)
    {
        var assessments = await lossAssessments.FindByWorkspaceAndDateRangeAsync(
            workspaceId, from, to, cancellationToken);
        if (assessments.Count == 0)
        {
            return null;
        }

        var errors = assessments.Select(a => a.ActualKw - a.ExpectedKw).ToList();
        var mae = errors.Average(e => Math.Abs(e));
        var rmse = Math.Sqrt(errors.Average(e => e * e));

        double? r2 = null;
        var meanActual = assessments.Average(a => a.ActualKw);
        var ssRes = errors.Sum(e => e * e);
        var ssTot = assessments.Sum(a => Math.Pow(a.ActualKw - meanActual, 2));
        if (ssTot > 0)
        {
            r2 = 1.0 - ssRes / ssTot;
        }

        double? mape = null;
        var nonzero = assessments.Where(a => Math.Abs(a.ActualKw) > 1e-9).ToList();
        if (nonzero.Count > 0)
        {
            mape = nonzero.Average(a => Math.Abs((a.ActualKw - a.ExpectedKw) / a.ActualKw)) * 100.0;
        }

        return new EvaluationMetricsDto(mae, rmse, r2, mape, assessments.Count);
    }
}
