namespace SolarX.Infrastructure.Time;

using SolarX.Application.Abstractions;

public sealed class SystemClock : IClock
{
    public DateTime NowLocal => DateTime.Now;

    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}
