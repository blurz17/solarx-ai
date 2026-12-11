using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using SolarX.Application.Abstractions;

namespace SolarX.Infrastructure.Data;

/// <summary>
/// Local file system implementation of <see cref="IFileStore"/>.
/// Writes <c>{UploadsPath}/{workspaceId}/{datasetId}.csv</c> and computes a
/// SHA-256 checksum at write time.
/// </summary>
public sealed class LocalFileStore(
    IOptions<DataOptions> options,
    IHostEnvironment environment) : IFileStore
{
    public async Task<(string BlobPath, string ChecksumSha256)> StoreAsync(
        Guid workspaceId,
        Guid datasetId,
        Stream content,
        CancellationToken cancellationToken = default)
    {
        var root = ResolveRoot(options.Value.UploadsPath, environment);
        var directory = Path.Combine(root, workspaceId.ToString("N"));
        Directory.CreateDirectory(directory);

        var fileName = $"{datasetId:N}.csv";
        var blobPath = Path.Combine(directory, fileName);

        using var sha = System.Security.Cryptography.SHA256.Create();
        using var output = File.Create(blobPath);

        await content.CopyToAsync(output, cancellationToken);
        output.Flush();

        output.Position = 0;
        var hash = await sha.ComputeHashAsync(output, cancellationToken);
        var checksum = Convert.ToHexString(hash).ToLowerInvariant();

        return (blobPath, checksum);
    }

    public Task<bool> ExistsAsync(
        Guid workspaceId,
        Guid datasetId,
        CancellationToken cancellationToken = default)
    {
        var root = ResolveRoot(options.Value.UploadsPath, environment);
        var blobPath = Path.Combine(root, workspaceId.ToString("N"), $"{datasetId:N}.csv");
        return Task.FromResult(File.Exists(blobPath));
    }

    public Task DeleteAsync(
        Guid workspaceId,
        Guid datasetId,
        CancellationToken cancellationToken = default)
    {
        var root = ResolveRoot(options.Value.UploadsPath, environment);
        var blobPath = Path.Combine(root, workspaceId.ToString("N"), $"{datasetId:N}.csv");
        if (File.Exists(blobPath))
        {
            File.Delete(blobPath);
        }

        return Task.CompletedTask;
    }

    public Task<Stream?> OpenReadAsync(
        Guid workspaceId,
        Guid datasetId,
        CancellationToken cancellationToken = default)
    {
        var root = ResolveRoot(options.Value.UploadsPath, environment);
        var blobPath = Path.Combine(root, workspaceId.ToString("N"), $"{datasetId:N}.csv");
        if (!File.Exists(blobPath))
        {
            return Task.FromResult<Stream?>(null);
        }

        return Task.FromResult<Stream?>(
            new FileStream(blobPath, FileMode.Open, FileAccess.Read, FileShare.Read,
                bufferSize: 64 * 1024, useAsync: true));
    }

    private static string ResolveRoot(string configuredPath, IHostEnvironment environment)
    {
        if (Path.IsPathRooted(configuredPath))
        {
            return configuredPath;
        }

        var contentRoot = environment.ContentRootPath;
        return Path.Combine(contentRoot, configuredPath);
    }
}
