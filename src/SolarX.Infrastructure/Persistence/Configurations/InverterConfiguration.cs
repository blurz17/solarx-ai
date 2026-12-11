using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Identity;
using SolarX.Domain.Plants;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class InverterConfiguration : IEntityTypeConfiguration<Inverter>
{
    public void Configure(EntityTypeBuilder<Inverter> builder)
    {
        builder.ToTable("inverters");

        builder.HasKey(inverter => inverter.Id);
        builder.Property(inverter => inverter.Id).HasColumnName("id");

        builder.Property(inverter => inverter.PlantId)
            .HasColumnName("plant_id")
            .IsRequired();

        builder.Property(inverter => inverter.SourceKey)
            .HasColumnName("source_key")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(inverter => inverter.Name)
            .HasColumnName("name")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(inverter => inverter.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(inverter => inverter.CreatedByUserId)
            .HasColumnName("created_by_user_id");

        builder.HasIndex(inverter => new { inverter.PlantId, inverter.SourceKey }).IsUnique();

        builder.HasOne<Plant>()
            .WithMany()
            .HasForeignKey(inverter => inverter.PlantId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(inverter => inverter.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
