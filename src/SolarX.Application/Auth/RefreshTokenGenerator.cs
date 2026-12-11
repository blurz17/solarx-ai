using System.Security.Cryptography;
using System.Text;

namespace SolarX.Application.Auth;

/// <summary>
/// Creates opaque refresh tokens and the hash that is stored in their place.
/// The token is 32 random bytes, base64url encoded; the hash is SHA-256 hex.
/// </summary>
public static class RefreshTokenGenerator
{
    public const int TokenByteLength = 32;

    public static RefreshTokenPair Create()
    {
        var token = Base64UrlEncode(RandomNumberGenerator.GetBytes(TokenByteLength));
        return new RefreshTokenPair(token, Hash(token));
    }

    public static string Hash(string token) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    private static string Base64UrlEncode(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}

public sealed record RefreshTokenPair(string Token, string TokenHash);
