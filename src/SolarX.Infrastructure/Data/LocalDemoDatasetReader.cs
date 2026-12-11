using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using SolarX.Application.Abstractions;
using SolarX.Domain.Audit;

namespace SolarX.Infrastructure.Data;

public sealed class LocalDemoDatasetReader(
    ICsvAuditReader csvAuditReader,
    IOptions<DataOptions> options,
    IHostEnvironment environment) : IDemoDatasetReader
{
    public async Task<IReadOnlyList<AuditReading>> ReadAsync(CancellationToken cancellationToken = default)
    {
        await using var stream = await OpenStreamAsync(cancellationToken);
        return await csvAuditReader.ReadAsync(stream, cancellationToken);
    }

    public Task<Stream> OpenStreamAsync(CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var path = ResolvePath(options.Value.DemoDatasetPath);
        if (!File.Exists(path))
        {
            throw new FileNotFoundException($"Demo test dataset not found at {path}", path);
        }

        return Task.FromResult<Stream>(new FileStream(
            path,
            FileMode.Open,
            FileAccess.Read,
            FileShare.Read,
            bufferSize: 64 * 1024,
            useAsync: true));
    }

    private string ResolvePath(string configuredPath)
    {
        if (Path.IsPathRooted(configuredPath))
        {
            return configuredPath;
        }

        var candidates = new List<string>();

        var contentRoot = environment.ContentRootPath;
        candidates.Add(Path.Combine(contentRoot, configuredPath));

        AddAncestors(new DirectoryInfo(contentRoot), candidates, configuredPath);
        AddAncestors(new DirectoryInfo(AppContext.BaseDirectory), candidates, configuredPath);

        return candidates.FirstOrDefault(File.Exists) ?? candidates[0];
    }

    private static void AddAncestors(DirectoryInfo? directory, List<string> candidates, string relativePath)
    {
        while (directory is not null)
        {
            candidates.Add(Path.Combine(directory.FullName, relativePath));
            directory = directory.Parent;
        }
    }
}
