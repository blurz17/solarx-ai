using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SolarX.Domain.Identity;
using SolarX.Infrastructure.Persistence;
using SolarX.Infrastructure.Persistence.Repositories;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class RefreshTokenStoreTests(PostgresServerFixture server) : IAsyncLifetime
{
    private PostgresTestDatabase _database = null!;
    private SolarXDbContext _dbContext = null!;
    private UserRepository _users = null!;
    private RefreshTokenRepository _tokens = null!;
    private UnitOfWork _unitOfWork = null!;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);

        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;

        _dbContext = new SolarXDbContext(options);
        _users = new UserRepository(_dbContext);
        _tokens = new RefreshTokenRepository(_dbContext);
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
        var user = NewUser();
        await _users.AddAsync(user);
        await _unitOfWork.SaveChangesAsync();

        var issuedAt = new DateTimeOffset(2026, 12, 10, 8, 0, 0, TimeSpan.Zero);
        var token = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            TokenHash = new string('a', 64),
            IssuedAt = issuedAt,
            ExpiresAt = issuedAt.AddDays(30),
            DeviceLabel = "Firefox on Windows",
            Ip = "203.0.113.7",
        };

        await _tokens.AddAsync(token);
        await _unitOfWork.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();

        var stored = await _tokens.FindByTokenHashAsync(token.TokenHash);

        stored.Should().NotBeNull();
        stored!.Id.Should().Be(token.Id);
        stored.UserId.Should().Be(user.Id);
        stored.TokenHash.Should().Be(token.TokenHash);
        stored.IssuedAt.Should().Be(issuedAt);
        stored.ExpiresAt.Should().Be(issuedAt.AddDays(30));
        stored.RevokedAt.Should().BeNull();
        stored.ReplacedById.Should().BeNull();
        stored.DeviceLabel.Should().Be("Firefox on Windows");
        stored.Ip.Should().Be("203.0.113.7");
    }

    [Fact]
    public async Task FindByTokenHash_UnknownHash_ReturnsNull()
    {
        (await _tokens.FindByTokenHashAsync(new string('b', 64))).Should().BeNull();
    }

    [Fact]
    public async Task Add_DuplicateTokenHash_IsRejectedByTheDatabase()
    {
        var user = NewUser();
        await _users.AddAsync(user);
        await _unitOfWork.SaveChangesAsync();

        var hash = new string('c', 64);
        await _tokens.AddAsync(NewToken(user.Id, hash));
        await _unitOfWork.SaveChangesAsync();

        await _tokens.AddAsync(NewToken(user.Id, hash));

        var act = () => _unitOfWork.SaveChangesAsync();

        await act.Should().ThrowAsync<DbUpdateException>();
    }

    [Fact]
    public async Task DeletingTheUser_CascadesToRefreshTokens()
    {
        var user = NewUser();
        await _users.AddAsync(user);
        await _tokens.AddAsync(NewToken(user.Id, new string('d', 64)));
        await _unitOfWork.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();

        var trackedUser = await _dbContext.Users.SingleAsync(candidate => candidate.Id == user.Id);
        _dbContext.Users.Remove(trackedUser);
        await _unitOfWork.SaveChangesAsync();

        (await _tokens.FindByTokenHashAsync(new string('d', 64))).Should().BeNull();
    }

    [Fact]
    public async Task ListActiveByUser_ReturnsOnlyLiveSessionsOfThatUser()
    {
        var user = NewUser();
        var other = NewUser();
        await _users.AddAsync(user);
        await _users.AddAsync(other);

        var active = NewToken(user.Id, new string('e', 64));
        var revoked = NewToken(user.Id, new string('f', 64));
        revoked.RevokedAt = DateTimeOffset.UtcNow;
        var expired = NewToken(user.Id, new string('g', 64));
        expired.ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-1);
        var someoneElse = NewToken(other.Id, new string('h', 64));

        await _tokens.AddAsync(active);
        await _tokens.AddAsync(revoked);
        await _tokens.AddAsync(expired);
        await _tokens.AddAsync(someoneElse);
        await _unitOfWork.SaveChangesAsync();

        var listed = await _tokens.ListActiveByUserAsync(user.Id, DateTimeOffset.UtcNow);

        listed.Should().ContainSingle().Which.Id.Should().Be(active.Id);
    }

    private static User NewUser() => new()
    {
        Id = Guid.NewGuid(),
        EmailNormalized = $"user-{Guid.NewGuid():N}@solarclean.demo",
        EmailDisplay = "user@solarclean.demo",
        PasswordHash = "hashed-value",
        DisplayName = "User",
        CreatedAt = DateTimeOffset.UtcNow,
        IsActive = true,
    };

    private static RefreshToken NewToken(Guid userId, string tokenHash)
    {
        var issuedAt = DateTimeOffset.UtcNow;
        return new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            TokenHash = tokenHash,
            IssuedAt = issuedAt,
            ExpiresAt = issuedAt.AddDays(30),
        };
    }
}
