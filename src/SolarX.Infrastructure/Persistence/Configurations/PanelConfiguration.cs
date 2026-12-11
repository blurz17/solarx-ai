using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;
using SolarX.Domain.Plants;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class PanelConfiguration : IEntityTypeConfiguration<Panel>
{
    public void Configure(EntityTypeBuilder<Panel> builder)
    {
        builder.ToTable("panels");

        builder.HasKey(panel => panel.Id);
        builder.Property(panel => panel.Id).HasColumnName("id");

        builder.Property(panel => panel.InverterId)
            .HasColumnName("inverter_id")
            .IsRequired();

        builder.Property(panel => panel.Name)
            .HasColumnName("name")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(panel => panel.PanelCount)
            .HasColumnName("panel_count")
            .IsRequired();

        builder.Property(panel => panel.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(panel => panel.CreatedByUserId)
            .HasColumnName("created_by_user_id");

        builder.HasOne<Inverter>()
            .WithMany()
            .HasForeignKey(panel => panel.InverterId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(panel => panel.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
