namespace SolarX.Application.Common;

public sealed class CsvAuditFormatException : Exception
{
    public CsvAuditFormatException(string message) : base(message)
    {
    }
}
