using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Datasets;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class DatasetConfiguration : IEntityTypeConfiguration<Dataset>
{
    public void Configure(EntityTypeBuilder<Dataset> builder)
    {
        builder.ToTable("datasets");

        builder.HasKey(dataset => dataset.Id);
        builder.Property(dataset => dataset.Id).HasColumnName("id");

        builder.Property(dataset => dataset.WorkspaceId)
            .HasColumnName("workspace_id")
            .IsRequired();

        builder.Property(dataset => dataset.Name)
            .HasColumnName("name")
            .HasMaxLength(255)
            .IsRequired();

        builder.Property(dataset => dataset.Algorithm)
            .HasColumnName("algorithm")
            .HasMaxLength(64);

        builder.Property(dataset => dataset.Status)
            .HasColumnName("status")
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(dataset => dataset.Checksum)
            .HasColumnName("checksum")
            .HasMaxLength(64)
            .IsRequired();

        builder.Property(dataset => dataset.BlobPath)
            .HasColumnName("blob_path")
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(dataset => dataset.RowCount)
            .HasColumnName("row_count")
            .IsRequired();

        builder.Property(dataset => dataset.RowsAccepted)
            .HasColumnName("rows_accepted")
            .IsRequired();

        builder.Property(dataset => dataset.RowsRejected)
            .HasColumnName("rows_rejected")
            .IsRequired();

        builder.Property(dataset => dataset.ByteSize)
            .HasColumnName("byte_size")
            .IsRequired();

        builder.Property(dataset => dataset.Progress)
            .HasColumnName("progress")
            .IsRequired();

        builder.Property(dataset => dataset.ErrorMessage)
            .HasColumnName("error_message");

        builder.Property(dataset => dataset.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(dataset => dataset.CreatedByUserId)
            .HasColumnName("created_by_user_id")
            .IsRequired();

        builder.Property(dataset => dataset.ProcessedAt)
            .HasColumnName("processed_at");

        builder.Property(dataset => dataset.DeletedAt)
            .HasColumnName("deleted_at");

        builder.HasOne<Workspace>()
            .WithMany()
            .HasForeignKey(dataset => dataset.WorkspaceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(dataset => dataset.CreatedByUserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(dataset => new { dataset.WorkspaceId, dataset.CreatedAt });
    }
}
