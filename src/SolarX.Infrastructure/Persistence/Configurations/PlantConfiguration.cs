using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;
using SolarX.Domain.Plants;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class PlantConfiguration : IEntityTypeConfiguration<Plant>
{
    public void Configure(EntityTypeBuilder<Plant> builder)
    {
        builder.ToTable("plants");

        builder.HasKey(plant => plant.Id);
        builder.Property(plant => plant.Id).HasColumnName("id");

        builder.Property(plant => plant.WorkspaceId)
            .HasColumnName("workspace_id")
            .IsRequired();

        builder.Property(plant => plant.Name)
            .HasColumnName("name")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(plant => plant.Slug)
            .HasColumnName("slug")
            .HasMaxLength(120)
            .IsRequired();
        builder.HasIndex(plant => plant.Slug).IsUnique();

        builder.Property(plant => plant.IsDemo)
            .HasColumnName("is_demo")
            .IsRequired();

        builder.Property(plant => plant.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(plant => plant.CreatedByUserId)
            .HasColumnName("created_by_user_id")
            .IsRequired();

        builder.HasOne<Workspace>()
            .WithMany()
            .HasForeignKey(plant => plant.WorkspaceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(plant => plant.CreatedByUserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
