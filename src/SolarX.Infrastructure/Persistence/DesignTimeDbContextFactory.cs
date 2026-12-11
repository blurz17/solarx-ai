using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace SolarX.Infrastructure.Persistence;

/// <summary>
/// Used only by <c>dotnet ef</c>. Migrations do not open a connection, so the
/// fallback is a developer convenience, not a production credential.
/// </summary>
public sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<SolarXDbContext>
{
    private const string LocalFallback =
        "Host=127.0.0.1;Port=5432;Database=solarx;Username=postgres;Password=postgres";

    public SolarXDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__SolarX");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            connectionString = LocalFallback;
        }

        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        return new SolarXDbContext(options);
    }
}
