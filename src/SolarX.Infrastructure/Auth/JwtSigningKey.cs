using Microsoft.Extensions.Hosting;

namespace SolarX.Infrastructure.Auth;

/// <summary>
/// Resolves the HS256 key once, for both token issuance and bearer validation.
/// Outside Development a key is mandatory; the fallback is dev-only so a local
/// run works without configuration.
/// </summary>
public static class JwtSigningKey
{
    private const string DevelopmentKey =
        "solarx-development-signing-key-not-for-production-0123456789";

    public static string Resolve(JwtOptions options, IHostEnvironment environment)
    {
        if (!string.IsNullOrWhiteSpace(options.SigningKey))
        {
            return options.SigningKey;
        }

        if (environment.IsProduction())
        {
            throw new InvalidOperationException(
                "Jwt:SigningKey is required outside the Development environment.");
        }

        return DevelopmentKey;
    }
}
