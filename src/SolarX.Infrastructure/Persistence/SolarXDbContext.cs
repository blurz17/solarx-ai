using Microsoft.EntityFrameworkCore;
using SolarX.Domain.Audit;
using SolarX.Domain.Datasets;
using SolarX.Domain.Identity;
using SolarX.Domain.Loss;
using SolarX.Domain.Plants;
using SolarX.Domain.Predictions;
using SolarX.Domain.Readings;
using SolarX.Domain.Recommendations;
using SolarX.Domain.Soiling;

namespace SolarX.Infrastructure.Persistence;

public sealed class SolarXDbContext(DbContextOptions<SolarXDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();

    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    public DbSet<Workspace> Workspaces => Set<Workspace>();

    public DbSet<WorkspaceMember> WorkspaceMembers => Set<WorkspaceMember>();

    public DbSet<Plant> Plants => Set<Plant>();

    public DbSet<Inverter> Inverters => Set<Inverter>();

    public DbSet<Panel> Panels => Set<Panel>();

    public DbSet<Reading> Readings => Set<Reading>();

    public DbSet<Dataset> Datasets => Set<Dataset>();

    public DbSet<DatasetCheck> DatasetChecks => Set<DatasetCheck>();

    public DbSet<Audit> Audits => Set<Audit>();

    public DbSet<AuditInverter> AuditInverters => Set<AuditInverter>();

    public DbSet<AuditDailyTrend> AuditDailyTrends => Set<AuditDailyTrend>();

    public DbSet<Prediction> Predictions => Set<Prediction>();

    public DbSet<DailyPanelSoiling> DailyPanelSoilings => Set<DailyPanelSoiling>();

    public DbSet<PanelCleaningEvent> PanelCleaningEvents => Set<PanelCleaningEvent>();

    public DbSet<StoredLossAssessment> LossAssessments => Set<StoredLossAssessment>();

    public DbSet<UserSetting> UserSettings => Set<UserSetting>();

    public DbSet<WorkspaceSetting> WorkspaceSettings => Set<WorkspaceSetting>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(SolarXDbContext).Assembly);
    }
}
