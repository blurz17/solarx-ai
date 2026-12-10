using SolarX.Domain.Identity;

namespace SolarX.Application.Abstractions;

public interface IPasswordHasher
{
    string Hash(User user, string password);

    bool Verify(User user, string password);
}
