using System.Globalization;
using CsvHelper;
using CsvHelper.Configuration;
using SolarX.Application.Abstractions;
using SolarX.Application.Common;
using SolarX.Domain.Audit;

namespace SolarX.Infrastructure.Csv;

/// <summary>
/// Reads inverter audit CSVs with the same case-insensitive column aliases and
/// defaults as the legacy Python implementation.
/// </summary>
public sealed class CsvAuditReader : ICsvAuditReader
{
    private static readonly string[] DateAliases = ["DATE_TIME", "date_time", "time"];
    private static readonly string[] PlantAliases = ["PLANT_ID", "plant_id", "plant"];
    private static readonly string[] SourceAliases = ["SOURCE_KEY", "source_key", "inverter_id", "inverter"];
    private static readonly string[] AcPowerAliases = ["AC_POWER", "ac_power", "power", "actual_ac_power"];
    private static readonly string[] IrradiationAliases = ["IRRADIATION", "irradiation", "irradiance"];
    private static readonly string[] AmbientAliases = ["AMBIENT_TEMPERATURE", "ambient_temperature", "temperature_2m", "ambient_temp"];
    private static readonly string[] ModuleAliases = ["MODULE_TEMPERATURE", "module_temperature"];
    private static readonly string[] HumidityAliases = ["relative_humidity_2m", "relative_humidity", "humidity"];
    private static readonly string[] CloudAliases = ["cloud_cover", "clouds"];
    private static readonly string[] WindAliases = ["wind_speed_10m", "wind_speed", "wind"];

    private static readonly string[] DateFormats =
    [
        "yyyy-MM-dd HH:mm:ss",
        "yyyy-MM-ddTHH:mm:ss",
        "yyyy-MM-dd HH:mm",
        "yyyy-MM-ddTHH:mm",
        "yyyy-MM-dd",
        "MM/dd/yyyy HH:mm:ss",
        "MM/dd/yyyy HH:mm",
        "MM/dd/yyyy",
    ];

    public async Task<IReadOnlyList<AuditReading>> ReadAsync(
        Stream stream,
        CancellationToken cancellationToken = default)
    {
        using var reader = new StreamReader(stream, leaveOpen: true);
        var config = new CsvConfiguration(CultureInfo.InvariantCulture)
        {
            HasHeaderRecord = true,
            MissingFieldFound = null,
            HeaderValidated = null,
            BadDataFound = null,
            TrimOptions = TrimOptions.Trim,
        };

        using var csv = new CsvReader(reader, config);

        if (!await csv.ReadAsync())
        {
            throw new CsvAuditFormatException("The CSV file is empty.");
        }

        csv.ReadHeader();
        var headers = csv.HeaderRecord ?? [];
        var columns = BuildColumnMap(headers);

        var dateColumn = FindColumn(columns, DateAliases);
        var plantColumn = FindColumn(columns, PlantAliases);
        var sourceColumn = FindColumn(columns, SourceAliases);
        var acPowerColumn = FindColumn(columns, AcPowerAliases)
            ?? throw new CsvAuditFormatException(
                $"Required column missing. Expected one of: {string.Join(", ", AcPowerAliases)}");
        var irradiationColumn = FindColumn(columns, IrradiationAliases)
            ?? throw new CsvAuditFormatException(
                $"Required column missing. Expected one of: {string.Join(", ", IrradiationAliases)}");
        var ambientColumn = FindColumn(columns, AmbientAliases);
        var moduleColumn = FindColumn(columns, ModuleAliases);
        var humidityColumn = FindColumn(columns, HumidityAliases);
        var cloudColumn = FindColumn(columns, CloudAliases);
        var windColumn = FindColumn(columns, WindAliases);

        var readings = new List<AuditReading>();
        var rowIndex = 0;

        while (await csv.ReadAsync())
        {
            cancellationToken.ThrowIfCancellationRequested();

            var currentIndex = rowIndex++;
            var date = dateColumn.HasValue
                ? ParseDate(Get(csv, dateColumn.Value))
                : new DateTime(2020, 6, 15, 8, 0, 0).AddMinutes(15 * currentIndex);

            if (date is null)
            {
                continue;
            }

            var acPower = ParseDouble(Get(csv, acPowerColumn));
            var irradiation = ParseDouble(Get(csv, irradiationColumn));
            if (acPower is null || irradiation is null)
            {
                continue;
            }

            var ambient = ParseDouble(Get(csv, ambientColumn)) ?? 30.0;
            var humidity = ParseDouble(Get(csv, humidityColumn)) ?? 50.0;
            var cloudCover = ParseDouble(Get(csv, cloudColumn)) ?? 35.0;
            var windSpeed = ParseDouble(Get(csv, windColumn)) ?? 10.0;
            var module = ParseDouble(Get(csv, moduleColumn)) ?? ambient + 25.0 * irradiation.Value;

            readings.Add(new AuditReading(
                date.Value,
                NormalizeKey(Get(csv, plantColumn), "1"),
                NormalizeKey(Get(csv, sourceColumn), "INV-01"),
                acPower.Value,
                irradiation.Value,
                ambient,
                module,
                humidity,
                cloudCover,
                windSpeed));
        }

        return readings;
    }

    private static string? Get(CsvReader csv, int? column) =>
        column.HasValue ? csv.GetField(column.Value) : null;

    private static Dictionary<string, int> BuildColumnMap(string[] headers)
    {
        var map = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < headers.Length; i++)
        {
            var header = headers[i].Trim();
            if (header.Length > 0)
            {
                map.TryAdd(header, i);
            }
        }

        return map;
    }

    private static int? FindColumn(Dictionary<string, int> columns, IEnumerable<string> aliases)
    {
        foreach (var alias in aliases)
        {
            if (columns.TryGetValue(alias, out var index))
            {
                return index;
            }
        }

        return null;
    }

    private static DateTime? ParseDate(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        if (DateTime.TryParseExact(value.Trim(), DateFormats, CultureInfo.InvariantCulture,
                DateTimeStyles.AllowWhiteSpaces, out var exact))
        {
            return exact;
        }

        return DateTime.TryParse(value, CultureInfo.InvariantCulture,
            DateTimeStyles.AllowWhiteSpaces, out var parsed)
            ? parsed
            : null;
    }

    private static double? ParseDouble(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return double.TryParse(value, NumberStyles.Float | NumberStyles.AllowThousands,
            CultureInfo.InvariantCulture, out var parsed)
            ? parsed
            : null;
    }

    private static string NormalizeKey(string? value, string fallback)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return fallback;
        }

        var trimmed = value.Trim();
        if (double.TryParse(trimmed, NumberStyles.Float, CultureInfo.InvariantCulture, out var number)
            && Math.Abs(number % 1) < double.Epsilon)
        {
            return ((long)number).ToString(CultureInfo.InvariantCulture);
        }

        return trimmed;
    }
}
