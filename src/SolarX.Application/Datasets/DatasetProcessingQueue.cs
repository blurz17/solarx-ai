using System.Threading.Channels;

namespace SolarX.Application.Datasets;

/// <summary>
/// In-process queue of dataset ids awaiting validation/processing. A single
/// <see cref="BackgroundService"/> consumes from this channel; the DB row is
/// the source of truth so interrupted datasets are recovered on startup.
/// </summary>
public sealed class DatasetProcessingQueue
{
    private readonly Channel<Guid> _channel;

    public DatasetProcessingQueue()
    {
        _channel = Channel.CreateUnbounded<Guid>(new UnboundedChannelOptions
        {
            SingleReader = false,
            SingleWriter = false,
        });
    }

    /// <summary>
    /// Enqueues a dataset for processing. Returns a completed task once accepted.
    /// </summary>
    public ValueTask EnqueueAsync(
        Guid datasetId,
        CancellationToken cancellationToken = default) =>
        _channel.Writer.WriteAsync(datasetId, cancellationToken);

    /// <summary>
    /// Dequeues the next dataset id, waiting if the channel is empty.
    /// </summary>
    public ValueTask<Guid> DequeueAsync(CancellationToken cancellationToken = default) =>
        _channel.Reader.ReadAsync(cancellationToken);

    /// <summary>
    /// The underlying reader, exposed so the worker can await completion.
    /// </summary>
    public ChannelReader<Guid> Reader => _channel.Reader;
}
