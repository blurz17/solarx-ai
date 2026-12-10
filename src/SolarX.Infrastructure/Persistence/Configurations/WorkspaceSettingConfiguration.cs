using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class WorkspaceSettingConfiguration : IEntityTypeConfiguration<WorkspaceSetting>
{
    public void Configure(EntityTypeBuilder<WorkspaceSetting> builder)
    {
        builder.ToTable("workspace_settings");

        builder.HasKey(setting => setting.Id);
        builder.Property(setting => setting.Id).HasColumnName("id");

        builder.Property(setting => setting.WorkspaceId)
            .HasColumnName("workspace_id")
            .IsRequired();

        builder.Property(setting => setting.SettingKey)
            .HasColumnName("setting_key")
            .HasMaxLength(64)
            .IsRequired();

        builder.Property(setting => setting.SettingValue)
            .HasColumnName("setting_value")
            .IsRequired();

        builder.Property(setting => setting.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.Property(setting => setting.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(setting => setting.CreatedByUserId)
            .HasColumnName("created_by_user_id");

        builder.HasIndex(setting => new { setting.WorkspaceId, setting.SettingKey }).IsUnique();

        builder.HasOne<Workspace>()
            .WithMany()
            .HasForeignKey(setting => setting.WorkspaceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(setting => setting.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
