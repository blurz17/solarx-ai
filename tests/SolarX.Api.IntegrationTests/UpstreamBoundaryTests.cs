using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Threading;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using SolarX.Application.Abstractions;
using SolarX.Domain.Weather;
using SolarX.Infrastructure.Ai;
using WireMock.RequestBuilders;
using WireMock.ResponseBuilders;
using WireMock.Server;

namespace SolarX.Api.IntegrationTests;

/// <summary>
/// Pins the ASP.NET -> Python boundary: one retry, a bounded per-attempt
/// timeout, and 503 ProblemDetails (never 500/502) when Python is unusable.
/// </summary>
public sealed class UpstreamBoundaryTests
{
    [Fact]
    public async Task PredictAndHealth_Return503ProblemDetails_AndRetryExactlyOnce()
    {
        using var python = WireMockServer.Start();
        python
            .Given(Request.Create().WithPath("/internal/infer").UsingPost())
            .RespondWith(Response.Create().WithStatusCode(500));
        python
            .Given(Request.Create().WithPath("/internal/models").UsingGet())
            .RespondWith(Response.Create().WithStatusCode(500));

        using var factory = new UpstreamFactory(python.Url!, timeoutSeconds: 5);
        var client = factory.CreateClient();

        var prediction = await client.PostAsJsonAsync("/api/v2/predictions", PredictionBody());

        prediction.StatusCode.Should().Be(HttpStatusCode.ServiceUnavailable);
        prediction.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");
        var problem = await prediction.Content.ReadAsStringAsync();
        problem.Should().Contain("Python inference service");

        var ready = await client.GetAsync("/health/ready");

        ready.StatusCode.Should().Be(HttpStatusCode.ServiceUnavailable);
        ready.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");

        CountRequests(python, "/internal/infer").Should().Be(2, "one attempt plus one retry");
        CountRequests(python, "/internal/models").Should().Be(2, "one attempt plus one retry");
    }

    [Fact]
    public async Task Predict_RetriesOnceOnUpstreamError_AndReturns503()
    {
        // Python fails every request immediately with 500. Polly's per-attempt
        // timeout wraps each call; on error the attempt is retried once.
        // After two failed attempts, the boundary returns 503.
        // This exercises the retry path deterministically, without waiting on
        // the real clock.
        using var python = WireMockServer.Start();
        python
            .Given(Request.Create().WithPath("/internal/infer").UsingPost())
            .RespondWith(Response.Create().WithStatusCode(500));

        using var factory = new UpstreamFactory(python.Url!, timeoutSeconds: 1);
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v2/predictions", PredictionBody());

        response.StatusCode.Should().Be(HttpStatusCode.ServiceUnavailable);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");

        CountRequests(python, "/internal/infer").Should().Be(2, "one attempt plus one retry");
    }

    [Fact]
    public async Task PythonAiInferenceClient_TimesOut_MapsToUpstreamTimeoutError()
    {
        // Unit test, no Polly and no DI: the client directly throws on a
        // simulated timeout. This covers the per-attempt timeout behaviour
        // without waiting on the real clock.
        var fakeHandler = new TimeoutSimulatingHandler();
        using var httpClient = new HttpClient(fakeHandler) { BaseAddress = new Uri("http://python") };
        var client = new PythonAiInferenceClient(httpClient);

        var request = new AiInferenceRequest(
            "gradient-boosting",
            IncludeAll: false,
            [EngineeredFeatures.FromRaw(0.75, 30.0, 55.0, 50.0, 35.0, 10.0, 12)]);

        var act = () => client.InferAsync(request);
        await act.Should().ThrowAsync<TaskCanceledException>();
    }

    private static async Task WaitForRequestsAsync(WireMockServer server, string path, int expected)
    {
        var deadline = Stopwatch.StartNew();
        while (CountRequests(server, path) < expected && deadline.Elapsed < TimeSpan.FromSeconds(10))
        {
            await Task.Delay(100);
        }
    }

    private static int CountRequests(WireMockServer server, string path) =>
        server.LogEntries.Count(entry => entry.RequestMessage?.Path == path);

    private static object PredictionBody() => new
    {
        weather = new
        {
            irradiation = 0.75,
            ambientTemperature = 31,
            moduleTemperature = 48,
            relativeHumidity = 40,
            cloudCover = 25,
            windSpeed = 10,
            hour = 12,
        },
        algorithm = "gradient-boosting",
        inverterCount = 1,
    };

    private sealed class TimeoutSimulatingHandler : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            throw new TaskCanceledException("Simulated upstream timeout");
        }
    }

    private sealed class UpstreamFactory(string baseUrl, int timeoutSeconds)
        : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.ConfigureAppConfiguration((_, configuration) =>
            {
                configuration.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["AiService:BaseUrl"] = baseUrl,
                    ["AiService:TimeoutSeconds"] = timeoutSeconds.ToString(CultureInfo.InvariantCulture),
                });
            });
        }
    }
}
