using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class WorkspaceMemberConfiguration : IEntityTypeConfiguration<WorkspaceMember>
{
    public void Configure(EntityTypeBuilder<WorkspaceMember> builder)
    {
        builder.ToTable("workspace_members");

        builder.HasKey(member => new { member.WorkspaceId, member.UserId });
        builder.Property(member => member.WorkspaceId).HasColumnName("workspace_id");
        builder.Property(member => member.UserId).HasColumnName("user_id");

        builder.Property(member => member.Role)
            .HasColumnName("role")
            .HasMaxLength(32)
            .HasConversion(
                role => role.ToString().ToLowerInvariant(),
                value => Enum.Parse<WorkspaceRole>(value, ignoreCase: true))
            .IsRequired();

        builder.Property(member => member.JoinedAt)
            .HasColumnName("joined_at")
            .IsRequired();

        builder.HasOne(member => member.Workspace)
            .WithMany()
            .HasForeignKey(member => member.WorkspaceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(member => member.User)
            .WithMany()
            .HasForeignKey(member => member.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
