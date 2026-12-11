using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SolarX.Application.Auth;
using SolarX.Domain.Identity;
using SolarX.Infrastructure.Persistence;
using SolarX.Infrastructure.Persistence.Repositories;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class UserStoreTests(PostgresServerFixture server) : IAsyncLifetime
{
    private PostgresTestDatabase _database = null!;
    private SolarXDbContext _dbContext = null!;
    private UserRepository _repository = null!;
    private UnitOfWork _unitOfWork = null!;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);

        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;

        _dbContext = new SolarXDbContext(options);
        _repository = new UserRepository(_dbContext);
        _unitOfWork = new UnitOfWork(_dbContext);
    }

    public async Task DisposeAsync()
    {
        await _dbContext.DisposeAsync();
        await _database.DisposeAsync();
    }

    [Fact]
    public async Task AddAndFind_RoundTripsEveryColumn()
    {
        var createdAt = new DateTimeOffset(2026, 12, 10, 8, 30, 0, TimeSpan.Zero);
        var user = new User
        {
            Id = Guid.NewGuid(),
            EmailNormalized = "alex@solarclean.demo",
            EmailDisplay = "Alex@SolarClean.Demo",
            PasswordHash = "hashed-value",
            DisplayName = "Alex",
            CreatedAt = createdAt,
            LastLoginAt = createdAt.AddMinutes(5),
            IsActive = true,
            FailedLoginCount = 2,
            LockedUntil = createdAt.AddMinutes(15),
        };

        await _repository.AddAsync(user);
        await _unitOfWork.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();

        var byId = await _repository.FindByIdAsync(user.Id);
        var byEmail = await _repository.FindByNormalizedEmailAsync("alex@solarclean.demo");

        byId.Should().NotBeNull();
        byEmail.Should().NotBeNull();
        byEmail!.Id.Should().Be(user.Id);
        byEmail.EmailNormalized.Should().Be("alex@solarclean.demo");
        byEmail.EmailDisplay.Should().Be("Alex@SolarClean.Demo");
        byEmail.PasswordHash.Should().Be("hashed-value");
        byEmail.DisplayName.Should().Be("Alex");
        byEmail.CreatedAt.Should().Be(createdAt);
        byEmail.LastLoginAt.Should().Be(createdAt.AddMinutes(5));
        byEmail.IsActive.Should().BeTrue();
        byEmail.FailedLoginCount.Should().Be(2);
        byEmail.LockedUntil.Should().Be(createdAt.AddMinutes(15));

        (await _repository.ExistsByNormalizedEmailAsync("alex@solarclean.demo")).Should().BeTrue();
        (await _repository.ExistsByNormalizedEmailAsync("other@solarclean.demo")).Should().BeFalse();
    }

    [Fact]
    public async Task Add_DuplicateNormalizedEmail_IsRejectedByTheDatabase()
    {
        await _repository.AddAsync(NewUser("alex@solarclean.demo"));
        await _unitOfWork.SaveChangesAsync();

        await _repository.AddAsync(NewUser("alex@solarclean.demo"));

        var act = () => _unitOfWork.SaveChangesAsync();

        await act.Should().ThrowAsync<DuplicateEmailException>();
    }

    private static User NewUser(string normalizedEmail) => new()
    {
        Id = Guid.NewGuid(),
        EmailNormalized = normalizedEmail,
        EmailDisplay = normalizedEmail,
        PasswordHash = "hashed-value",
        DisplayName = "Alex",
        CreatedAt = DateTimeOffset.UtcNow,
        IsActive = true,
    };
}
