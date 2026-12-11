using FluentAssertions;
using SolarX.Domain.Identity;

namespace SolarX.Domain.Tests;

public sealed class PasswordPolicyTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("123456789")]
    public void Validate_RejectsPasswordsShorterThanTheMinimum(string? password)
    {
        PasswordPolicy.Validate(password).Should().ContainSingle()
            .Which.Should().Contain("at least 10 characters");
    }

    [Theory]
    [InlineData("1234567890")]
    [InlineData("qwertyuiop")]
    [InlineData("QWERTYUIOP")]
    public void Validate_RejectsCommonPasswordsCaseInsensitively(string password)
    {
        PasswordPolicy.Validate(password).Should().ContainSingle()
            .Which.Should().Contain("too common");
    }

    [Fact]
    public void Validate_AcceptsAPasswordThatMeetsThePolicy()
    {
        PasswordPolicy.Validate("SolarX-Demo-2026").Should().BeEmpty();
    }
}
