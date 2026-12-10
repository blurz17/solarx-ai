using FluentAssertions;
using SolarX.Application.Auth;

namespace SolarX.Application.Tests;

public sealed class RefreshTokenGeneratorTests
{
    [Fact]
    public void Create_ReturnsBase64UrlTokenAndLowercaseHexHash()
    {
        var pair = RefreshTokenGenerator.Create();

        pair.Token.Should().MatchRegex("^[A-Za-z0-9_-]{43}$");
        pair.TokenHash.Should().MatchRegex("^[0-9a-f]{64}$");
        pair.TokenHash.Should().Be(RefreshTokenGenerator.Hash(pair.Token));
    }

    [Fact]
    public void Create_ProducesDifferentTokensAndHashes()
    {
        var first = RefreshTokenGenerator.Create();
        var second = RefreshTokenGenerator.Create();

        second.Token.Should().NotBe(first.Token);
        second.TokenHash.Should().NotBe(first.TokenHash);
    }

    [Fact]
    public void Hash_IsStableForTheSameToken()
    {
        const string token = "fixed-token";

        RefreshTokenGenerator.Hash(token).Should().Be(RefreshTokenGenerator.Hash(token));
    }
}
