namespace SolarX.Infrastructure.Auth;

public sealed class JwtOptions
{
    public string Issuer { get; set; } = "solarx";

    public string Audience { get; set; } = "solarx-api";

    public int AccessTokenMinutes { get; set; } = 15;

    public string? SigningKey { get; set; }
}
