using FluentAssertions;
using SolarX.Domain.Identity;

namespace SolarX.Domain.Tests;

public sealed class EmailNormalizerTests
{
    [Theory]
    [InlineData("  Alex@SolarClean.Demo ", "alex@solarclean.demo")]
    [InlineData("ALEX@SOLARCLEAN.DEMO", "alex@solarclean.demo")]
    [InlineData("alex@solarclean.demo", "alex@solarclean.demo")]
    public void Normalize_TrimsAndLowerCases(string input, string expected)
    {
        EmailNormalizer.Normalize(input).Should().Be(expected);
    }
}
