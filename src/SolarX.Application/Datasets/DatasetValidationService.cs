using System.Globalization;
using CsvHelper;
using CsvHelper.Configuration;
using SolarX.Application.Abstractions;
using SolarX.Domain.Prediction;

namespace SolarX.Application.Datasets;

/// <summary>
/// Validates an uploaded dataset file against the check engine rules.
/// </summary>
public sealed class DatasetValidationService : IDatasetValidationService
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

    public async Task<DatasetValidationResult> ValidateAsync(
        Stream csvStream,
        string? algorithm,
        CancellationToken cancellationToken = default)
    {
        var checks = new List<DatasetCheckResult>();
        var rowCount = 0;
        var rowsAccepted = 0;
        var rowsRejected = 0;
        var hasErrors = false;

        // ── Structural checks ──
        csvStream.Position = 0;
        using var reader = new StreamReader(csvStream, leaveOpen: true);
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
            checks.Add(Check("file_empty", "error", "The CSV file contains no data rows.",
                "Upload a non-empty CSV file.", 0, []));
            return new DatasetValidationResult(true, 0, 0, 0, checks);
        }

        csv.ReadHeader();
        var headers = csv.HeaderRecord ?? [];
        var columns = BuildColumnMap(headers);

        var dateCol = FindColumn(columns, DateAliases);
        var plantCol = FindColumn(columns, PlantAliases);
        var sourceCol = FindColumn(columns, SourceAliases);
        var acPowerCol = FindColumn(columns, AcPowerAliases);
        var irradiationCol = FindColumn(columns, IrradiationAliases);
        var ambientCol = FindColumn(columns, AmbientAliases);
        var moduleCol = FindColumn(columns, ModuleAliases);
        var humidityCol = FindColumn(columns, HumidityAliases);
        var cloudCol = FindColumn(columns, CloudAliases);
        var windCol = FindColumn(columns, WindAliases);

        var missingRequired = new List<string>();
        if (dateCol is null) missingRequired.Add("DATE_TIME");
        if (acPowerCol is null) missingRequired.Add("AC_POWER");
        if (irradiationCol is null) missingRequired.Add("IRRADIATION");

        if (missingRequired.Count > 0)
        {
            checks.Add(Check("required_columns_missing", "error",
                $"Required column(s) missing: {string.Join(", ", missingRequired)}.",
                $"Add column(s): {string.Join(", ", missingRequired)}. Accepted aliases: DATE_TIME/date_time/time, AC_POWER/ac_power/power/actual_ac_power, IRRADIATION/irradiation/irradiance.",
                0, []));
            hasErrors = true;
            return new DatasetValidationResult(true, rowCount, rowsAccepted, rowsRejected, checks);
        }

        // ── column_defaulted checks (optional columns absent → defaults applied) ──
        if (moduleCol is null)
        {
            checks.Add(Check("column_defaulted", "defaulted",
                "Module temperature column absent; derived as ambient + 25 × irradiation.",
                "Add a MODULE_TEMPERATURE column to avoid silent derivation.",
                0, []));
        }
        if (humidityCol is null)
        {
            checks.Add(Check("column_defaulted", "defaulted",
                "Humidity column absent; defaulted to 50%.",
                "Add a humidity column to avoid silent defaulting.",
                0, []));
        }
        if (cloudCol is null)
        {
            checks.Add(Check("column_defaulted", "defaulted",
                "Cloud cover column absent; defaulted to 35%.",
                "Add a cloud cover column to avoid silent defaulting.",
                0, []));
        }
        if (windCol is null)
        {
            checks.Add(Check("column_defaulted", "defaulted",
                "Wind speed column absent; defaulted to 10.",
                "Add a wind speed column to avoid silent defaulting.",
                0, []));
        }
        if (ambientCol is null)
        {
            checks.Add(Check("column_defaulted", "defaulted",
                "Ambient temperature column absent; defaulted to 30 °C.",
                "Add an ambient temperature column to avoid silent defaulting.",
                0, []));
        }

        // ── Algorithm check ──
        if (!string.IsNullOrWhiteSpace(algorithm) &&
            ModelCatalog.FindById(algorithm) is null)
        {
            checks.Add(Check("unknown_algorithm", "error",
                $"Unknown algorithm '{algorithm}'.",
                $"Use one of: {string.Join(", ", ModelCatalog.All.Select(a => a.Id))}.",
                0, []));
            hasErrors = true;
        }

        // ── Row-level checks ──
        var seenTimestamps = new HashSet<string>();
        var duplicateTimestampRows = new List<object?>();
        var unparseableDateCount = 0;
        var nonNumericCount = 0;
        var outOfRangeCount = 0;
        var missingValueCounts = new Dictionary<string, int>
        {
            ["ambient"] = 0, ["humidity"] = 0, ["cloud"] = 0, ["wind"] = 0,
        };
        var totalDataRows = 0;
        var previousTimestamp = default(DateTime?);
        var timeGapRows = new List<object?>();

        var rowIndex = 0;
        while (await csv.ReadAsync())
        {
            cancellationToken.ThrowIfCancellationRequested();
            totalDataRows++;
            var currentIndex = rowIndex++;

            var dateRaw = Get(csv, dateCol);
            var date = ParseDate(dateRaw);
            if (date is null)
            {
                unparseableDateCount++;
                continue;
            }

            var plantRaw = Get(csv, plantCol) ?? "1";
            var sourceRaw = Get(csv, sourceCol) ?? "INV-01";
            var sourceKey = NormalizeKey(sourceRaw);

            var timestampKey = $"{plantRaw}|{sourceKey}|{date:O}";
            if (!seenTimestamps.Add(timestampKey))
            {
                duplicateTimestampRows.Add(new object?[] { currentIndex, plantRaw, sourceKey, date.Value.ToString("o") });
            }

            // Check for time gaps > 6h
            if (previousTimestamp.HasValue)
            {
                var gap = date.Value - previousTimestamp.Value;
                if (gap.TotalHours > 6)
                {
                    timeGapRows.Add(new object?[] { currentIndex, previousTimestamp.Value.ToString("o"), date.Value.ToString("o"), gap.TotalHours });
                }
            }
            previousTimestamp = date.Value;

            // Numeric parsing
            var acPowerRaw = Get(csv, acPowerCol);
            var irradiationRaw = Get(csv, irradiationCol);
            var acPower = ParseDouble(acPowerRaw);
            var irradiation = ParseDouble(irradiationRaw);

            if (acPower is null || irradiation is null)
            {
                nonNumericCount++;
                rowsRejected++;
                continue;
            }

            // Range checks
            var outOfRange = false;
            if (irradiation < 0 || irradiation > 1.5) outOfRange = true;
            if (ambientCol.HasValue)
            {
                var ambient = ParseDouble(Get(csv, ambientCol.Value));
                if (ambient.HasValue && (ambient < -10 || ambient > 55)) outOfRange = true;
            }
            if (humidityCol.HasValue)
            {
                var humidity = ParseDouble(Get(csv, humidityCol.Value));
                if (humidity.HasValue && (humidity < 0 || humidity > 100)) outOfRange = true;
            }
            if (cloudCol.HasValue)
            {
                var cloud = ParseDouble(Get(csv, cloudCol.Value));
                if (cloud.HasValue && (cloud < 0 || cloud > 100)) outOfRange = true;
            }

            if (outOfRange)
            {
                outOfRangeCount++;
            }

            // Missing value tracking
            if (!humidityCol.HasValue || string.IsNullOrWhiteSpace(Get(csv, humidityCol.Value)))
                missingValueCounts["humidity"]++;
            if (!cloudCol.HasValue || string.IsNullOrWhiteSpace(Get(csv, cloudCol.Value)))
                missingValueCounts["cloud"]++;
            if (!windCol.HasValue || string.IsNullOrWhiteSpace(Get(csv, windCol.Value)))
                missingValueCounts["wind"]++;
            if (!ambientCol.HasValue || string.IsNullOrWhiteSpace(Get(csv, ambientCol.Value)))
                missingValueCounts["ambient"]++;

            rowsAccepted++;
        }

        rowCount = totalDataRows;

        // ── Emit check results ──
        if (unparseableDateCount > 0 &&
            (double)unparseableDateCount / totalDataRows > 0.05)
        {
            checks.Add(Check("date_unparseable", "error",
                $"{unparseableDateCount} of {totalDataRows} rows ({(double)unparseableDateCount / totalDataRows:P0}) have unreadable timestamps.",
                "Fix the DATE_TIME column format (e.g. yyyy-MM-dd HH:mm:ss).",
                unparseableDateCount,
                Take(duplicateTimestampRows, 5)));
            hasErrors = true;
        }

        if (nonNumericCount > 0)
        {
            checks.Add(Check("numeric_unparseable", "error",
                $"{nonNumericCount} row(s) have non-numeric values in required numeric columns (AC_POWER, IRRADIATION).",
                "Ensure AC_POWER and IRRADIATION contain only numeric values.",
                nonNumericCount,
                Take(duplicateTimestampRows, 5)));
            hasErrors = true;
        }

        if (outOfRangeCount > 0)
        {
            checks.Add(Check("value_out_of_range", "error",
                $"{outOfRangeCount} row(s) have values outside acceptable ranges (irradiation 0-1.5, ambient -10..55, humidity/cloud 0-100, hour 0-23).",
                "Correct the out-of-range values in the source file.",
                outOfRangeCount,
                Take(duplicateTimestampRows, 5)));
            hasErrors = true;
        }

        if (duplicateTimestampRows.Count > 0)
        {
            checks.Add(Check("duplicate_timestamps", "warning",
                $"{duplicateTimestampRows.Count} duplicate (inverter, timestamp) pair(s) found.",
                "Remove or correct duplicate rows in the source file.",
                duplicateTimestampRows.Count,
                Take(duplicateTimestampRows, 5)));
        }

        if (missingValueCounts["humidity"] > 0 &&
            (double)missingValueCounts["humidity"] / totalDataRows > 0.20)
        {
            checks.Add(Check("missing_value_ratio", "warning",
                $"{missingValueCounts["humidity"]} of {totalDataRows} rows ({(double)missingValueCounts["humidity"] / totalDataRows:P0}) are missing humidity.",
                "Provide humidity values or accept the default (50%).",
                missingValueCounts["humidity"],
                []));
        }
        if (missingValueCounts["cloud"] > 0 &&
            (double)missingValueCounts["cloud"] / totalDataRows > 0.20)
        {
            checks.Add(Check("missing_value_ratio", "warning",
                $"{missingValueCounts["cloud"]} of {totalDataRows} rows ({(double)missingValueCounts["cloud"] / totalDataRows:P0}) are missing cloud cover.",
                "Provide cloud cover values or accept the default (35%).",
                missingValueCounts["cloud"],
                []));
        }
        if (missingValueCounts["wind"] > 0 &&
            (double)missingValueCounts["wind"] / totalDataRows > 0.20)
        {
            checks.Add(Check("missing_value_ratio", "warning",
                $"{missingValueCounts["wind"]} of {totalDataRows} rows ({(double)missingValueCounts["wind"] / totalDataRows:P0}) are missing wind speed.",
                "Provide wind speed values or accept the default (10).",
                missingValueCounts["wind"],
                []));
        }
        if (missingValueCounts["ambient"] > 0 &&
            (double)missingValueCounts["ambient"] / totalDataRows > 0.20)
        {
            checks.Add(Check("missing_value_ratio", "warning",
                $"{missingValueCounts["ambient"]} of {totalDataRows} rows ({(double)missingValueCounts["ambient"] / totalDataRows:P0}) are missing ambient temperature.",
                "Provide ambient temperature values.",
                missingValueCounts["ambient"],
                []));
        }

        if (timeGapRows.Count > 0)
        {
            checks.Add(Check("time_gap", "warning",
                $"{timeGapRows.Count} time gap(s) greater than 6 hours detected within the recorded span.",
                "Fill in missing timestamps or investigate data collection gaps.",
                timeGapRows.Count,
                Take(timeGapRows, 5)));
        }

        if (totalDataRows > 0 && totalDataRows < 100)
        {
            checks.Add(Check("too_few_rows", "error",
                $"Only {totalDataRows} row(s) in the file; minimum is 100.",
                "Upload a larger dataset with at least 100 rows.",
                totalDataRows,
                []));
            hasErrors = true;
        }

        return new DatasetValidationResult(hasErrors, rowCount, rowsAccepted, rowsRejected, checks);
    }

    public async Task<DatasetPreview> PreviewAsync(
        Stream csvStream,
        int maxRows,
        CancellationToken cancellationToken = default)
    {
        if (maxRows < 1)
        {
            maxRows = 20;
        }
        if (maxRows > 100)
        {
            maxRows = 100;
        }

        csvStream.Position = 0;
        using var reader = new StreamReader(csvStream, leaveOpen: true);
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
            return new DatasetPreview([], []);
        }

        csv.ReadHeader();
        var headers = csv.HeaderRecord ?? [];
        var columns = headers.Where(h => h.Length > 0).ToList();

        var rows = new List<IReadOnlyList<object?>>();
        var rowIndex = 0;
        while (await csv.ReadAsync())
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (rowIndex >= maxRows)
            {
                break;
            }

            var row = new List<object?>();
            for (var i = 0; i < columns.Count; i++)
            {
                row.Add(csv.GetField(i));
            }

            rows.Add(row);
            rowIndex++;
        }

        return new DatasetPreview(columns, rows);
    }

    private static DatasetCheckResult Check(
        string code, string severity, string message, string? fixHint,
        int affectedRows, IReadOnlyList<object?> sampleRows) =>
        new(code, severity, message, fixHint, affectedRows, sampleRows.Cast<object?>().ToList());

    private static IReadOnlyList<object?> Take(IReadOnlyList<object?> rows, int max) =>
        rows.Take(max).ToList();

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

    private static string? Get(CsvReader csv, int? column) =>
        column.HasValue ? csv.GetField(column.Value) : null;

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

    private static string NormalizeKey(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return "INV-01";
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
