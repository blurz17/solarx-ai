using Microsoft.AspNetCore.Identity;
using SolarX.Application.Abstractions;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Auth;

/// <summary>
/// ASP.NET Core's PBKDF2 hasher over our own <see cref="User"/> row. There is no
/// Identity UI and no Identity store; only the hasher is reused.
/// </summary>
public sealed class IdentityPasswordHasher : IPasswordHasher
{
    private readonly PasswordHasher<User> _hasher = new();

    public string Hash(User user, string password) => _hasher.HashPassword(user, password);

    public bool Verify(User user, string password) =>
        _hasher.VerifyHashedPassword(user, user.PasswordHash, password) != PasswordVerificationResult.Failed;
}
