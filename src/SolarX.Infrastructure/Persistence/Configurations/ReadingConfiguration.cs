using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SolarX.Domain.Datasets;
using SolarX.Domain.Identity;
using SolarX.Domain.Plants;
using SolarX.Domain.Readings;

namespace SolarX.Infrastructure.Persistence.Configurations;

internal sealed class ReadingConfiguration : IEntityTypeConfiguration<Reading>
{
    public void Configure(EntityTypeBuilder<Reading> builder)
    {
        builder.ToTable("readings");

        builder.HasKey(reading => reading.Id);
        builder.Property(reading => reading.Id).HasColumnName("id");

        builder.Property(reading => reading.PlantId)
            .HasColumnName("plant_id")
            .IsRequired();

        builder.Property(reading => reading.InverterId).HasColumnName("inverter_id");

        builder.Property(reading => reading.SourceKey)
            .HasColumnName("source_key")
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(reading => reading.Timestamp)
            .HasColumnName("timestamp")
            .IsRequired();

        builder.Property(reading => reading.AcPowerKw)
            .HasColumnName("ac_power_kw")
            .IsRequired();

        builder.Property(reading => reading.Irradiation)
            .HasColumnName("irradiation")
            .IsRequired();

        builder.Property(reading => reading.AmbientTemperature)
            .HasColumnName("ambient_temperature")
            .IsRequired();

        builder.Property(reading => reading.ModuleTemperature)
            .HasColumnName("module_temperature")
            .IsRequired();

        builder.Property(reading => reading.RelativeHumidity)
            .HasColumnName("relative_humidity")
            .IsRequired();

        builder.Property(reading => reading.CloudCover)
            .HasColumnName("cloud_cover")
            .IsRequired();

        builder.Property(reading => reading.WindSpeed)
            .HasColumnName("wind_speed")
            .IsRequired();

        builder.Property(reading => reading.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(reading => reading.CreatedByUserId)
            .HasColumnName("created_by_user_id");

        builder.Property(reading => reading.DatasetId)
            .HasColumnName("dataset_id");

        builder.HasIndex(reading => new { reading.PlantId, reading.SourceKey, reading.Timestamp });

        builder.HasOne<Plant>()
            .WithMany()
            .HasForeignKey(reading => reading.PlantId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<Dataset>()
            .WithMany()
            .HasForeignKey(reading => reading.DatasetId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne<Inverter>()
            .WithMany()
            .HasForeignKey(reading => reading.InverterId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(reading => reading.CreatedByUserId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
