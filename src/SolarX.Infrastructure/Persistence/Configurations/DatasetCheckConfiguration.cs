using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Datasets;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class DatasetCheckConfiguration : IEntityTypeConfiguration<DatasetCheck>
{
    public void Configure(EntityTypeBuilder<DatasetCheck> builder)
    {
        builder.ToTable("dataset_checks");

        builder.HasKey(check => check.Id);
        builder.Property(check => check.Id).HasColumnName("id");

        builder.Property(check => check.DatasetId)
            .HasColumnName("dataset_id")
            .IsRequired();

        builder.Property(check => check.Code)
            .HasColumnName("code")
            .HasMaxLength(64)
            .IsRequired();

        builder.Property(check => check.Severity)
            .HasColumnName("severity")
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(check => check.Message)
            .HasColumnName("message")
            .IsRequired();

        builder.Property(check => check.FixHint).HasColumnName("fix_hint");

        builder.Property(check => check.AffectedRows)
            .HasColumnName("affected_rows")
            .IsRequired();

        builder.Property(check => check.SampleRows).HasColumnName("sample_rows");

        builder.Property(check => check.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.HasOne<Dataset>()
            .WithMany()
            .HasForeignKey(check => check.DatasetId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
