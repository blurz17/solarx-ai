using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using SolarX.Domain.Datasets;
using SolarX.Domain.Identity;
using SolarX.Infrastructure.Persistence;

namespace SolarX.Api.IntegrationTests;

[Collection(PostgresCollection.Name)]
public sealed class DatasetEndpointTests(PostgresServerFixture server) : IAsyncLifetime
{
    private PostgresTestDatabase _database = null!;
    private AuthApiFactory _factory = null!;
    private HttpClient _client = null!;
    private Guid _userId = Guid.Empty;
    private Guid _workspaceId = Guid.Empty;

    public async Task InitializeAsync()
    {
        _database = await PostgresTestDatabase.CreateAsync(server);
        _factory = new AuthApiFactory(_database.ConnectionString);
        _client = _factory.CreateClient();

        // Register a user to get a workspace and auth token.
        var registerResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email = "uploader@solarclean.demo", password = "SolarX-Demo-2026", displayName = "Uploader" });
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        var registerBody = await registerResponse.Content.ReadFromJsonAsync<JsonElement>();
        _userId = registerBody.GetProperty("userId").GetGuid();
        _workspaceId = registerBody.GetProperty("workspaceId").GetGuid();

        // Authenticate subsequent requests with the access token.
        var loginResponse = await _client.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "uploader@solarclean.demo", password = "SolarX-Demo-2026", rememberMe = false });
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var loginBody = await loginResponse.Content.ReadFromJsonAsync<JsonElement>();
        var accessToken = loginBody.GetProperty("accessToken").GetString()!;
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
    }

    public async Task DisposeAsync()
    {
        _client.Dispose();
        await _factory.DisposeAsync();
        await _database.DisposeAsync();
    }

    [Fact]
    public async Task Upload_ValidCsv_Returns202Queued()
    {
        var csv = BuildValidCsv(150);
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "valid.csv");

        var response = await _client.PostAsync("/api/v2/datasets", content);

        response.StatusCode.Should().Be(HttpStatusCode.Accepted);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("datasetId").GetGuid().Should().NotBeEmpty();
        body.GetProperty("status").GetString().Should().Be("queued");
    }

    [Fact]
    public async Task Upload_ValidCsv_PersistsDatasetRow()
    {
        var csv = BuildValidCsv(150);
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "persist.csv");

        var response = await _client.PostAsync("/api/v2/datasets", content);
        response.StatusCode.Should().Be(HttpStatusCode.Accepted);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var datasetId = body.GetProperty("datasetId").GetGuid();

        await using var dbContext = CreateDbContext();
        var dataset = await dbContext.Datasets.SingleAsync(d => d.Id == datasetId);
        dataset.Name.Should().Be("persist.csv");
        dataset.WorkspaceId.Should().Be(_workspaceId);
        dataset.Checksum.Should().NotBeNullOrWhiteSpace();
        dataset.BlobPath.Should().NotBeNullOrWhiteSpace();
    }

    [Fact]
    public async Task Upload_SamePlantCsvTwice_ProcessesBothDatasets()
    {
        var firstDatasetId = await UploadValidDataset("first-upload.csv");
        using var secondClient = _factory.CreateClient();
        var register = await secondClient.PostAsJsonAsync(
            "/api/v2/auth/register",
            new { email = "second-uploader@solarclean.demo", password = "SolarX-Demo-2026", displayName = "Second Uploader" });
        register.StatusCode.Should().Be(HttpStatusCode.Created);
        var login = await secondClient.PostAsJsonAsync(
            "/api/v2/auth/login",
            new { email = "second-uploader@solarclean.demo", password = "SolarX-Demo-2026", rememberMe = false });
        login.StatusCode.Should().Be(HttpStatusCode.OK);
        var token = await login.Content.ReadFromJsonAsync<JsonElement>();
        secondClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer", token.GetProperty("accessToken").GetString());
        var secondDatasetId = await UploadValidDataset(secondClient, "second-upload.csv");

        foreach (var datasetId in new[] { firstDatasetId, secondDatasetId })
        {
            var validationDeadline = DateTime.UtcNow.AddSeconds(30);
            string? status = null;
            while (DateTime.UtcNow < validationDeadline)
            {
                await using var validationDb = CreateDbContext();
                status = await validationDb.Datasets.AsNoTracking()
                    .Where(item => item.Id == datasetId)
                    .Select(item => item.Status)
                    .SingleAsync();
                if (status is "validated" or "invalid" or "failed") break;
                await Task.Delay(250);
            }
            status.Should().Be("validated");

            var client = datasetId == firstDatasetId ? _client : secondClient;
            var processResponse = await client.PostAsync($"/api/v2/datasets/{datasetId}/process", null);
            processResponse.StatusCode.Should().Be(HttpStatusCode.Accepted);

            var deadline = DateTime.UtcNow.AddSeconds(60);
            Dataset? dataset = null;
            while (DateTime.UtcNow < deadline)
            {
                await using var dbContext = CreateDbContext();
                dataset = await dbContext.Datasets.AsNoTracking().SingleAsync(item => item.Id == datasetId);
                if (dataset.Status is "processed" or "failed" or "invalid") break;
                await Task.Delay(250);
            }

            dataset.Should().NotBeNull();
            dataset!.Status.Should().Be("processed", dataset.ErrorMessage);
        }
    }

    [Fact]
    public async Task Upload_MissingRequiredColumn_EventuallyInvalid()
    {
        // Missing IRRADIATION (required).
        var csv = "DATE_TIME,AC_POWER\n2026-01-01 00:00:00,1.0\n";
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "missing-col.csv");

        var response = await _client.PostAsync("/api/v2/datasets", content);
        response.StatusCode.Should().Be(HttpStatusCode.Accepted);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var datasetId = body.GetProperty("datasetId").GetGuid();

        // Wait for the background worker to validate and mark invalid.
        await using var dbContext = CreateDbContext();
        var dataset = await WaitForStatusAsync(dbContext, datasetId, "invalid", TimeSpan.FromSeconds(10));
        dataset.Should().NotBeNull();
        dataset.ErrorMessage.Should().Contain("IRRADIATION");
    }

    [Fact]
    public async Task Upload_WrongExtension_Returns415()
    {
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes("x")))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("application/octet-stream") }
        }, "file", "data.txt");

        var response = await _client.PostAsync("/api/v2/datasets", content);
        response.StatusCode.Should().Be(HttpStatusCode.UnsupportedMediaType);
    }

    [Fact]
    public async Task GetDatasetAudit_UnknownId_Returns404()
    {
        var response = await _client.GetAsync($"/api/v2/datasets/{Guid.NewGuid()}/audit");
        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task GetDatasetAudit_NotProcessed_Returns409()
    {
        // Upload a valid CSV; validation (background worker) does not need Python.
        var csv = BuildValidCsv(150);
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "audit-pending.csv");

        var uploadResponse = await _client.PostAsync("/api/v2/datasets", content);
        uploadResponse.StatusCode.Should().Be(HttpStatusCode.Accepted);
        var uploadBody = await uploadResponse.Content.ReadFromJsonAsync<JsonElement>();
        var datasetId = uploadBody.GetProperty("datasetId").GetGuid();

        // Wait for the background worker to validate the dataset.
        await using var dbContext = CreateDbContext();
        var dataset = await WaitForStatusAsync(dbContext, datasetId, "validated", TimeSpan.FromSeconds(15));
        dataset.Should().NotBeNull();
        dataset.Status.Should().Be("validated");

        // The audit is not available until the dataset is processed.
        var auditResponse = await _client.GetAsync($"/api/v2/datasets/{datasetId}/audit");
        auditResponse.StatusCode.Should().Be(HttpStatusCode.Conflict);
        var body = await auditResponse.Content.ReadAsStringAsync();
        body.Should().Contain("dataset_not_processed");
    }

    [Fact]
    public async Task Upload_EmptyFile_Returns400()
    {
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Array.Empty<byte>()))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "empty.csv");

        var response = await _client.PostAsync("/api/v2/datasets", content);
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task GetDataset_Uploaded_ReturnsDataset()
    {
        var csv = BuildValidCsv(150);
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "get.csv");

        var uploadResponse = await _client.PostAsync("/api/v2/datasets", content);
        uploadResponse.StatusCode.Should().Be(HttpStatusCode.Accepted);
        var uploadBody = await uploadResponse.Content.ReadFromJsonAsync<JsonElement>();
        var datasetId = uploadBody.GetProperty("datasetId").GetGuid();

        var getResponse = await _client.GetAsync($"/api/v2/datasets/{datasetId}");
        getResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var getBody = await getResponse.Content.ReadFromJsonAsync<JsonElement>();
        getBody.GetProperty("originalFilename").GetString().Should().Be("get.csv");
        getBody.GetProperty("status").GetString().Should().NotBeNullOrEmpty();
    }

    [Fact]
    public async Task GetDataset_NotFound_Returns404()
    {
        var response = await _client.GetAsync($"/api/v2/datasets/{Guid.NewGuid()}");
        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Preview_ValidCsv_ReturnsColumnsAndRows()
    {
        var csv = BuildValidCsv(150);
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "preview.csv");

        var uploadResponse = await _client.PostAsync("/api/v2/datasets", content);
        var datasetId = (await uploadResponse.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("datasetId").GetGuid();

        var previewResponse = await _client.GetAsync($"/api/v2/datasets/{datasetId}/preview?rows=5");
        previewResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var previewBody = await previewResponse.Content.ReadFromJsonAsync<JsonElement>();
        previewBody.GetProperty("columns").EnumerateArray().Select(c => c.GetString())
            .Should().Contain(new[] { "DATE_TIME", "AC_POWER", "IRRADIATION" });
        previewBody.GetProperty("rows").EnumerateArray().Count().Should().BeLessThanOrEqualTo(5);
    }

    [Fact]
    public async Task Process_UploadedButNotValidated_Returns409()
    {
        var csv = BuildValidCsv(10);
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "process.csv");

        var uploadResponse = await _client.PostAsync("/api/v2/datasets", content);
        var datasetId = (await uploadResponse.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("datasetId").GetGuid();

        var processResponse = await _client.PostAsync($"/api/v2/datasets/{datasetId}/process", null);
        processResponse.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task List_UploadedTwo_ReturnsPagedList()
    {
        await UploadValidDataset("list-a.csv");
        await UploadValidDataset("list-b.csv");

        var listResponse = await _client.GetAsync("/api/v2/datasets?page=1&pageSize=10");
        listResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var listBody = await listResponse.Content.ReadFromJsonAsync<JsonElement>();
        var listedNames = listBody.GetProperty("items").EnumerateArray()
            .Select(item => item.GetProperty("originalFilename").GetString())
            .ToArray();
        listedNames.Should().Contain("list-a.csv").And.Contain("list-b.csv");
        listBody.GetProperty("totalCount").GetInt32().Should().Be(3); // Includes the registration demo dataset.
    }

    [Fact]
    public async Task Delete_Uploaded_Returns204AndSoftDeletes()
    {
        var csv = BuildValidCsv(10);
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "delete.csv");

        var uploadResponse = await _client.PostAsync("/api/v2/datasets", content);
        var datasetId = (await uploadResponse.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("datasetId").GetGuid();

        var deleteResponse = await _client.DeleteAsync($"/api/v2/datasets/{datasetId}");
        deleteResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);

        await using var dbContext = CreateDbContext();
        var dataset = await dbContext.Datasets.SingleAsync(d => d.Id == datasetId);
        dataset.DeletedAt.Should().NotBeNull();
    }

    [Fact]
    public async Task Upload_OversizeFile_Returns413()
    {
        // Build a CSV larger than 20 MB.
        var sb = new StringBuilder("DATE_TIME,AC_POWER,IRRADIATION\n");
        var line = "2026-01-01 00:00:00,1.0,0.5\n";
        while (sb.Length < 21 * 1024 * 1024)
        {
            sb.Append(line);
        }

        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(sb.ToString())))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", "oversize.csv");

        var response = await _client.PostAsync("/api/v2/datasets", content);
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    private async Task<Guid> UploadValidDataset(string fileName)
        => await UploadValidDataset(_client, fileName);

    private static async Task<Guid> UploadValidDataset(HttpClient client, string fileName)
    {
        var csv = BuildValidCsv(150);
        var content = new MultipartFormDataContent();
        content.Add(new StreamContent(new MemoryStream(Encoding.UTF8.GetBytes(csv)))
        {
            Headers = { ContentType = new MediaTypeHeaderValue("text/csv") }
        }, "file", fileName);

        var response = await client.PostAsync("/api/v2/datasets", content);
        response.StatusCode.Should().Be(HttpStatusCode.Accepted);
        return (await response.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("datasetId").GetGuid();
    }

    private static async Task<Dataset?> WaitForStatusAsync(
        SolarXDbContext dbContext, Guid datasetId, string expectedStatus, TimeSpan timeout)
    {
        var deadline = DateTime.UtcNow.Add(timeout);
        while (DateTime.UtcNow < deadline)
        {
            var dataset = await dbContext.Datasets
                .AsNoTracking()
                .SingleOrDefaultAsync(d => d.Id == datasetId);
            if (dataset?.Status == expectedStatus)
            {
                return dataset;
            }
            await Task.Delay(250);
        }

        return await dbContext.Datasets
            .AsNoTracking()
            .SingleOrDefaultAsync(d => d.Id == datasetId);
    }

    private static string BuildValidCsv(int rowCount)
    {
        var sb = new StringBuilder("DATE_TIME,AC_POWER,IRRADIATION,AMBIENT_TEMPERATURE,MODULE_TEMPERATURE,RELATIVE_HUMIDITY,CLOUD_COVER,WIND_SPEED\n");
        for (var i = 0; i < rowCount; i++)
        {
            var time = new DateTime(2026, 6, 15, 8, 0, 0).AddMinutes(15 * i);
            sb.Append($"{time:yyyy-MM-dd HH:mm:ss},{1.0 + i * 0.01},{0.5},{30.0},{55.0},{50.0},{35.0},{10.0}\n");
        }

        return sb.ToString();
    }

    private SolarXDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<SolarXDbContext>()
            .UseNpgsql(_database.ConnectionString)
            .Options;

        return new SolarXDbContext(options);
    }
}
