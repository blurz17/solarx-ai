using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Soiling;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class DailyPanelSoilingConfiguration : IEntityTypeConfiguration<DailyPanelSoiling>
{
    public void Configure(EntityTypeBuilder<DailyPanelSoiling> builder)
    {
        builder.ToTable("daily_panel_soiling");

        // Composite natural key: one row per panel per day within a workspace.
        builder.HasKey(dps => new { dps.WorkspaceId, dps.PanelId, dps.Date });

        builder.Property(dps => dps.WorkspaceId)
            .HasColumnName("workspace_id")
            .IsRequired();

        builder.Property(dps => dps.PanelId)
            .HasColumnName("panel_id")
            .IsRequired();

        builder.Property(dps => dps.InverterId)
            .HasColumnName("inverter_id")
            .IsRequired();

        builder.Property(dps => dps.Date)
            .HasColumnName("date")
            .IsRequired();

        builder.Property(dps => dps.Readings)
            .HasColumnName("readings")
            .IsRequired();

        builder.Property(dps => dps.ExpectedKwh)
            .HasColumnName("expected_kwh")
            .IsRequired();

        builder.Property(dps => dps.ActualKwh)
            .HasColumnName("actual_kwh")
            .IsRequired();

        builder.Property(dps => dps.Pr)
            .HasColumnName("pr")
            .IsRequired();

        builder.Property(dps => dps.SoilingRatio)
            .HasColumnName("soiling_ratio")
            .IsRequired();

        builder.Property(dps => dps.Confidence)
            .HasColumnName("confidence")
            .IsRequired();

        builder.Property(dps => dps.Suspect)
            .HasColumnName("suspect")
            .IsRequired();

        builder.Property(dps => dps.ComputedAt)
            .HasColumnName("computed_at")
            .IsRequired();

        // Analytics queries filter by workspace + date range.
        builder.HasIndex(dps => new { dps.WorkspaceId, dps.Date })
            .HasDatabaseName("ix_daily_panel_soiling_workspace_date");
    }
}
