using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class UserSettingConfiguration : IEntityTypeConfiguration<UserSetting>
{
    public void Configure(EntityTypeBuilder<UserSetting> builder)
    {
        builder.ToTable("user_settings");

        builder.HasKey(setting => setting.Id);
        builder.Property(setting => setting.Id).HasColumnName("id");

        builder.Property(setting => setting.UserId)
            .HasColumnName("user_id")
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

        builder.HasIndex(setting => new { setting.UserId, setting.SettingKey }).IsUnique();

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(setting => setting.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(setting => setting.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
