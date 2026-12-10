using Microsoft.EntityFrameworkCore;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence;

public sealed class SolarXDbContext(DbContextOptions<SolarXDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();

    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(SolarXDbContext).Assembly);
    }
}
