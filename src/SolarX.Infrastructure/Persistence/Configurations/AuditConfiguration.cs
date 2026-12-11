using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Audit;
using SolarX.Domain.Datasets;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class AuditConfiguration : IEntityTypeConfiguration<Audit>
{
    public void Configure(EntityTypeBuilder<Audit> builder)
    {
        builder.ToTable("audits");

        builder.HasKey(audit => audit.Id);
        builder.Property(audit => audit.Id).HasColumnName("id");

        builder.Property(audit => audit.WorkspaceId)
            .HasColumnName("workspace_id");

        builder.Property(audit => audit.DatasetId).HasColumnName("dataset_id");

        builder.Property(audit => audit.Algorithm)
            .HasColumnName("algorithm")
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(audit => audit.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(audit => audit.CreatedByUserId).HasColumnName("created_by_user_id");

        builder.HasIndex(audit => new { audit.WorkspaceId, audit.CreatedAt });

        builder.HasOne<Workspace>()
            .WithMany()
            .HasForeignKey(audit => audit.WorkspaceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Dataset>()
            .WithMany()
            .HasForeignKey(audit => audit.DatasetId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(audit => audit.CreatedByUserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
