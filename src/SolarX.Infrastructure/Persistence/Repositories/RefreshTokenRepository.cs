using Microsoft.EntityFrameworkCore;
using SolarX.Application.Abstractions;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class RefreshTokenRepository(SolarXDbContext dbContext) : IRefreshTokenRepository
{
    public async Task AddAsync(RefreshToken token, CancellationToken cancellationToken = default) =>
        await dbContext.RefreshTokens.AddAsync(token, cancellationToken);

    public Task<RefreshToken?> FindByTokenHashAsync(
        string tokenHash,
        CancellationToken cancellationToken = default) =>
        dbContext.RefreshTokens.SingleOrDefaultAsync(
            token => token.TokenHash == tokenHash,
            cancellationToken);

    public async Task<IReadOnlyList<RefreshToken>> ListActiveByUserAsync(
        Guid userId,
        DateTimeOffset now,
        CancellationToken cancellationToken = default) =>
        await dbContext.RefreshTokens
            .Where(token => token.UserId == userId
                && token.RevokedAt == null
                && now < token.ExpiresAt)
            .ToListAsync(cancellationToken);
}
