namespace SolarX.Application.Abstractions;

public interface IClock
{
    DateTime NowLocal { get; }
}
