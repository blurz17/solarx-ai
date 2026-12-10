using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Audit;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class AuditInverterConfiguration : IEntityTypeConfiguration<AuditInverter>
{
    public void Configure(EntityTypeBuilder<AuditInverter> builder)
    {
        builder.ToTable("audit_inverters");

        builder.HasKey(auditInverter => auditInverter.Id);
        builder.Property(auditInverter => auditInverter.Id).HasColumnName("id");

        builder.Property(auditInverter => auditInverter.AuditId)
            .HasColumnName("audit_id")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.PlantId)
            .HasColumnName("plant_id")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(auditInverter => auditInverter.SourceKey)
            .HasColumnName("source_key")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(auditInverter => auditInverter.Readings)
            .HasColumnName("readings")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.ActualKw)
            .HasColumnName("actual_kw")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.ExpectedKw)
            .HasColumnName("expected_kw")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.LossKw)
            .HasColumnName("loss_kw")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.PerformanceRatio)
            .HasColumnName("performance_ratio")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.OutageCount)
            .HasColumnName("outage_count")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.Status)
            .HasColumnName("status")
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(auditInverter => auditInverter.Recommendation)
            .HasColumnName("recommendation")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(auditInverter => auditInverter.CreatedByUserId)
            .HasColumnName("created_by_user_id");

        builder.HasOne<Audit>()
            .WithMany()
            .HasForeignKey(auditInverter => auditInverter.AuditId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(auditInverter => auditInverter.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
