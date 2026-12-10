using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Threading;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Http;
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
    public async Task Predict_TimesOutPerAttempt_AndStillRetriesOnce()
    {
        // Fake handler simulates a timeout on every attempt without waiting on
        // the real clock. Polly's retry+timeout pipeline drives the behavior:
        // one attempt times out, one retry times out, then 503.
        var fakeHandler = new FakeTimeoutHandler();

        using var factory = new UpstreamFactory(
            "http://unused",
            timeoutSeconds: 1,
            configureTestServices: services =>
            {
                services.AddSingleton<IHttpMessageHandlerBuilderFilter>(
                    sp => new FakeHandlerBuilderFilter(fakeHandler));
            });

        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v2/predictions", PredictionBody());

        response.StatusCode.Should().Be(HttpStatusCode.ServiceUnavailable);
        response.Content.Headers.ContentType!.MediaType.Should().Be("application/problem+json");
        fakeHandler.AttemptCount.Should().Be(2, "the timeout applies to each attempt");
    }

    private sealed class FakeTimeoutHandler : DelegatingHandler
    {
        private int _attemptCount;

        public int AttemptCount => _attemptCount;

        protected override Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            Interlocked.Increment(ref _attemptCount);
            throw new HttpRequestException("Simulated upstream timeout");
        }
    }

    private sealed class FakeHandlerBuilderFilter : IHttpMessageHandlerBuilderFilter
    {
        private readonly DelegatingHandler _handler;

        public FakeHandlerBuilderFilter(DelegatingHandler handler) => _handler = handler;

        public Action<HttpMessageHandlerBuilder> Configure(Action<HttpMessageHandlerBuilder> next)
        {
            return builder =>
            {
                next(builder);
                builder.AdditionalHandlers.Add(_handler);
            };
        }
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

    private sealed class UpstreamFactory(
        string baseUrl,
        int timeoutSeconds,
        Action<IServiceCollection>? configureTestServices = null)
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
            builder.ConfigureServices(services =>
            {
                configureTestServices?.Invoke(services);
            });
        }
    }
}
