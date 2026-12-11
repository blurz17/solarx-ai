using Microsoft.EntityFrameworkCore;
using Npgsql;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Api.IntegrationTests;

/// <summary>
/// A uniquely named, migrated database on the collection's PostgreSQL server,
/// dropped when the owning test finishes. Created per test, not per class, so
/// tests never see each other's rows and can run in parallel across collections.
/// </summary>
public sealed class PostgresTestDatabase : IAsyncDisposable
{
    private readonly string _adminConnectionString;
    private readonly string _databaseName;

    private PostgresTestDatabase(
        string adminConnectionString,
        string databaseName,
        string connectionString)
    {
        _adminConnectionString = adminConnectionString;
        _databaseName = databaseName;
        ConnectionString = connectionString;
    }

    public string ConnectionString { get; }

    public static async Task<PostgresTestDatabase> CreateAsync(PostgresServerFixture server)
    {
        var databaseName = $"solarx_test_{Guid.NewGuid():N}";

        await using (var connection = new NpgsqlConnection(server.AdminConnectionString))
        {
            await connection.OpenAsync();
            await using var command = connection.CreateCommand();
            command.CommandText = $"CREATE DATABASE \"{databaseName}\"";
            await command.ExecuteNonQueryAsync();
        }

        var builder = new NpgsqlConnectionStringBuilder(server.AdminConnectionString)
        {
            Database = databaseName,
        };
        var connectionString = builder.ConnectionString;

        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        await using (var dbContext = new SolarXDbContext(options))
        {
            await dbContext.Database.MigrateAsync();
        }

        return new PostgresTestDatabase(server.AdminConnectionString, databaseName, connectionString);
    }

    public async ValueTask DisposeAsync()
    {
        NpgsqlConnection.ClearAllPools();

        await using var connection = new NpgsqlConnection(_adminConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = $"DROP DATABASE IF EXISTS \"{_databaseName}\" WITH (FORCE)";
        await command.ExecuteNonQueryAsync();
    }
}
