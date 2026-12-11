using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("users");

        builder.HasKey(user => user.Id);
        builder.Property(user => user.Id).HasColumnName("id");

        builder.Property(user => user.EmailNormalized)
            .HasColumnName("email_normalized")
            .HasMaxLength(320)
            .IsRequired();
        builder.HasIndex(user => user.EmailNormalized).IsUnique();

        builder.Property(user => user.EmailDisplay)
            .HasColumnName("email_display")
            .HasMaxLength(320)
            .IsRequired();

        builder.Property(user => user.PasswordHash)
            .HasColumnName("password_hash")
            .IsRequired();

        builder.Property(user => user.DisplayName)
            .HasColumnName("display_name")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(user => user.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(user => user.LastLoginAt).HasColumnName("last_login_at");

        builder.Property(user => user.IsActive)
            .HasColumnName("is_active")
            .IsRequired();

        builder.Property(user => user.FailedLoginCount)
            .HasColumnName("failed_login_count")
            .IsRequired();

        builder.Property(user => user.LockedUntil).HasColumnName("locked_until");
    }
}
