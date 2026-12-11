using Npgsql;
using Testcontainers.PostgreSql;

namespace SolarX.Api.IntegrationTests;

/// <summary>
/// One PostgreSQL 16 server per test collection. Locally the server is a
/// Testcontainers <c>postgres:16</c> container; CI sets
/// <c>SOLARX_TEST_POSTGRES</c> to the postgres service instead.
/// Each test gets its own database on this server (see
/// <see cref="PostgresTestDatabase"/>), so tests stay isolated without
/// truncating shared tables.
/// </summary>
public sealed class PostgresServerFixture : IAsyncLifetime
{
    private const string ExternalServerVariable = "SOLARX_TEST_POSTGRES";

    private PostgreSqlContainer? _container;

    public string AdminConnectionString { get; private set; } = string.Empty;

    public async Task InitializeAsync()
    {
        var externalConnectionString = Environment.GetEnvironmentVariable(ExternalServerVariable);
        if (!string.IsNullOrWhiteSpace(externalConnectionString))
        {
            AdminConnectionString = externalConnectionString;
            return;
        }

        _container = new PostgreSqlBuilder("postgres:16")
            .WithDatabase("postgres")
            .WithUsername("postgres")
            .WithPassword("postgres")
            .Build();

        await _container.StartAsync();
        AdminConnectionString = _container.GetConnectionString();
    }

    public async Task DisposeAsync()
    {
        if (_container is not null)
        {
            await _container.DisposeAsync();
        }
    }
}

[CollectionDefinition(PostgresCollection.Name)]
public sealed class PostgresCollection : ICollectionFixture<PostgresServerFixture>
{
    public const string Name = "postgres";
}
