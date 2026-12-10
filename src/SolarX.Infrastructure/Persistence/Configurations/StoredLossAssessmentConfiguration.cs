using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;
using SolarX.Domain.Loss;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class StoredLossAssessmentConfiguration : IEntityTypeConfiguration<StoredLossAssessment>
{
    public void Configure(EntityTypeBuilder<StoredLossAssessment> builder)
    {
        builder.ToTable("loss_assessments");

        builder.HasKey(assessment => assessment.Id);
        builder.Property(assessment => assessment.Id).HasColumnName("id");

        builder.Property(assessment => assessment.UserId)
            .HasColumnName("user_id")
            .IsRequired();

        builder.Property(assessment => assessment.WorkspaceId)
            .HasColumnName("workspace_id")
            .IsRequired();

        builder.Property(assessment => assessment.Algorithm)
            .HasColumnName("algorithm")
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(assessment => assessment.RequestPayload)
            .HasColumnName("request_payload")
            .IsRequired();

        builder.Property(assessment => assessment.ResponsePayload)
            .HasColumnName("response_payload")
            .IsRequired();

        builder.Property(assessment => assessment.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(assessment => assessment.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Workspace>()
            .WithMany()
            .HasForeignKey(assessment => assessment.WorkspaceId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
