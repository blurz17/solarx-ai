using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SolarX.Application.Abstractions;
using SolarX.Domain.Identity;

namespace SolarX.Infrastructure.Auth;

/// <summary>Issues short-lived HS256 access tokens.</summary>
public sealed class JwtAccessTokenIssuer : IAccessTokenIssuer
{
    private readonly JwtOptions _options;
    private readonly JsonWebTokenHandler _handler = new();
    private readonly SigningCredentials _credentials;
    private readonly IClock _clock;

    public JwtAccessTokenIssuer(JwtOptions options, string signingKey, IClock clock)
    {
        _options = options;
        _clock = clock;

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey));
        _credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
    }

    public AccessToken Issue(User user, Guid sessionId, Guid workspaceId, string role)
    {
        var now = _clock.UtcNow;
        var expires = now.AddMinutes(_options.AccessTokenMinutes);

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _options.Issuer,
            Audience = _options.Audience,
            IssuedAt = now.UtcDateTime,
            NotBefore = now.UtcDateTime,
            Expires = expires.UtcDateTime,
            SigningCredentials = _credentials,
            Claims = new Dictionary<string, object>
            {
                ["sub"] = user.Id.ToString(),
                ["email"] = user.EmailDisplay,
                ["name"] = user.DisplayName,
                ["sid"] = sessionId.ToString(),
                ["workspace_id"] = workspaceId.ToString(),
                ["role"] = role,
            },
        };

        var token = _handler.CreateToken(descriptor);
        return new AccessToken(token, (int)TimeSpan.FromMinutes(_options.AccessTokenMinutes).TotalSeconds);
    }
}
