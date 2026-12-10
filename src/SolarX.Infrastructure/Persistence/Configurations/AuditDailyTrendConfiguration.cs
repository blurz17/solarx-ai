using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Audit;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class AuditDailyTrendConfiguration : IEntityTypeConfiguration<AuditDailyTrend>
{
    public void Configure(EntityTypeBuilder<AuditDailyTrend> builder)
    {
        builder.ToTable("audit_daily_trends");

        builder.HasKey(trend => trend.Id);
        builder.Property(trend => trend.Id).HasColumnName("id");

        builder.Property(trend => trend.AuditId)
            .HasColumnName("audit_id")
            .IsRequired();

        builder.Property(trend => trend.Date)
            .HasColumnName("date")
            .IsRequired();

        builder.Property(trend => trend.ActualKw)
            .HasColumnName("actual_kw")
            .IsRequired();

        builder.Property(trend => trend.ExpectedKw)
            .HasColumnName("expected_kw")
            .IsRequired();

        builder.Property(trend => trend.LossKw)
            .HasColumnName("loss_kw")
            .IsRequired();

        builder.Property(trend => trend.PerformanceRatio)
            .HasColumnName("performance_ratio")
            .IsRequired();

        builder.HasOne<Audit>()
            .WithMany()
            .HasForeignKey(trend => trend.AuditId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
