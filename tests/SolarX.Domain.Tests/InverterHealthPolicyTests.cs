using FluentAssertions;
using SolarX.Domain.Audit;

namespace SolarX.Domain.Tests;

public sealed class InverterHealthPolicyTests
{
    [Theory]
    [InlineData(0.95, 0, InverterStatus.Healthy)]
    [InlineData(0.90, 0, InverterStatus.Healthy)]
    [InlineData(0.85, 0, InverterStatus.Warning)]
    [InlineData(0.95, 5, InverterStatus.Warning)]
    [InlineData(0.75, 0, InverterStatus.Critical)]
    [InlineData(0.95, 15, InverterStatus.Critical)]
    public void Classify_UsesDocumentedThresholds(double performanceRatio, int outages, InverterStatus expected)
    {
        InverterHealthPolicy.Classify(performanceRatio, outages).Should().Be(expected);
    }

    [Fact]
    public void Classify_ReturnsStatusCodes_AndRecommendations()
    {
        InverterHealthPolicy.Classify(0.95, 0).ToCode().Should().Be("HEALTHY");
        InverterHealthPolicy.Classify(0.85, 0).ToCode().Should().Be("WARNING");
        InverterHealthPolicy.Classify(0.75, 0).ToCode().Should().Be("CRITICAL");

        InverterHealthPolicy.RecommendationFor(InverterStatus.Healthy).Should().Be("Operating normally");
        InverterHealthPolicy.RecommendationFor(InverterStatus.Warning).Should().Contain("cleaning");
        InverterHealthPolicy.RecommendationFor(InverterStatus.Critical).Should().Contain("fault logs");
    }
}
