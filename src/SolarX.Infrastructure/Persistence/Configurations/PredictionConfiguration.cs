using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;
using SolarX.Domain.Predictions;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class PredictionConfiguration : IEntityTypeConfiguration<Prediction>
{
    public void Configure(EntityTypeBuilder<Prediction> builder)
    {
        builder.ToTable("predictions");

        builder.HasKey(prediction => prediction.Id);
        builder.Property(prediction => prediction.Id).HasColumnName("id");

        builder.Property(prediction => prediction.UserId)
            .HasColumnName("user_id")
            .IsRequired();

        builder.Property(prediction => prediction.WorkspaceId)
            .HasColumnName("workspace_id")
            .IsRequired();

        builder.Property(prediction => prediction.Algorithm)
            .HasColumnName("algorithm")
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(prediction => prediction.RequestPayload)
            .HasColumnName("request_payload")
            .IsRequired();

        builder.Property(prediction => prediction.ResponsePayload)
            .HasColumnName("response_payload")
            .IsRequired();

        builder.Property(prediction => prediction.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(prediction => prediction.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Workspace>()
            .WithMany()
            .HasForeignKey(prediction => prediction.WorkspaceId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
