using Microsoft.EntityFrameworkCore;
using Npgsql;
using SolarX.Application.Abstractions;
using SolarX.Application.Auth;

namespace SolarX.Infrastructure.Persistence.Repositories;

public sealed class UnitOfWork(SolarXDbContext dbContext) : IUnitOfWork
{
    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (IsDuplicateEmail(exception))
        {
            throw new DuplicateEmailException(
                "An account with this email already exists.",
                exception);
        }
    }

    private static bool IsDuplicateEmail(DbUpdateException exception) =>
        exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
        } postgres
        && postgres.ConstraintName?.Contains("email_normalized", StringComparison.Ordinal) == true;
}
