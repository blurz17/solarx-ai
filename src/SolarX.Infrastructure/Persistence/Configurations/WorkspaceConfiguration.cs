using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class WorkspaceConfiguration : IEntityTypeConfiguration<Workspace>
{
    public void Configure(EntityTypeBuilder<Workspace> builder)
    {
        builder.ToTable("workspaces");

        builder.HasKey(workspace => workspace.Id);
        builder.Property(workspace => workspace.Id).HasColumnName("id");

        builder.Property(workspace => workspace.Name)
            .HasColumnName("name")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(workspace => workspace.Slug)
            .HasColumnName("slug")
            .HasMaxLength(120)
            .IsRequired();
        builder.HasIndex(workspace => workspace.Slug).IsUnique();

        builder.Property(workspace => workspace.IsDemo)
            .HasColumnName("is_demo")
            .IsRequired();

        builder.Property(workspace => workspace.Plan)
            .HasColumnName("plan")
            .HasMaxLength(32)
            .IsRequired();

        builder.Property(workspace => workspace.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(workspace => workspace.CreatedByUserId)
            .HasColumnName("created_by_user_id")
            .IsRequired();

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(workspace => workspace.CreatedByUserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
