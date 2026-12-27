using System.Globalization;

namespace ThirdPrairie.Data;

/// <summary>Reads the bank's SQLite database.</summary>
/// <remarks>The database lives on the JavaScript side of the worker.</remarks>
public static class BankDatabase
{
    /// <summary>
    /// Set by the compiler host. Returns one flat array:
    /// the column count, then the column names, then every cell from left to right, row by row.
    /// </summary>
    internal static Func<string, object?[], object?[]>? Executor { get; set; }

    /// <summary>Runs one SQL statement. Each <c>?</c> in the SQL takes the next argument.</summary>
    public static IReadOnlyList<Row> Query(string sql, params object?[] arguments)
    {
        var execute = Executor ?? throw new InvalidOperationException("No database is connected.");
        var flat = execute(sql, Array.ConvertAll(arguments, ToSqlite));

        var columnCount = Convert.ToInt32(flat[0], CultureInfo.InvariantCulture);
        var columns = new Dictionary<string, int>(columnCount, StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < columnCount; i++)
        {
            columns[(string)flat[1 + i]!] = i;
        }

        var rows = new List<Row>();
        for (var start = 1 + columnCount; columnCount > 0 && start < flat.Length; start += columnCount)
        {
            rows.Add(new Row(columns, flat.AsSpan(start, columnCount).ToArray()));
        }

        return rows;
    }

    private static object? ToSqlite(object? value) => value switch
    {
        DateTime moment => moment.ToString(Row.DateFormat, CultureInfo.InvariantCulture),
        int or long or short or byte => Convert.ToDouble(value, CultureInfo.InvariantCulture),
        null or string or double or bool => value,
        _ => throw new NotSupportedException($"A {value.GetType().Name} cannot be sent to the database."),
    };
}

/// <summary>The database of one application, opened with the connection string from its App.config.</summary>
public sealed class Database
{
    public Database(string connectionString)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new ArgumentException("The connection string is empty.", nameof(connectionString));
        }
    }

    /// <summary>Runs one SQL statement. Each <c>?</c> in the SQL takes the next argument.</summary>
    public IReadOnlyList<Row> Query(string sql, params object?[] arguments) => BankDatabase.Query(sql, arguments);
}

/// <summary>One row of a query result. SQLite has no date or decimal type, so the conversions live here.</summary>
public sealed class Row
{
    internal const string DateFormat = "yyyy-MM-dd HH:mm:ss";

    private readonly Dictionary<string, int> _columns;
    private readonly object?[] _cells;

    internal Row(Dictionary<string, int> columns, object?[] cells)
    {
        _columns = columns;
        _cells = cells;
    }

    public object? this[string column] => _columns.TryGetValue(column, out var index)
        ? _cells[index]
        : throw new ArgumentException($"The query returned no column named '{column}'.");

    public bool IsNull(string column) => this[column] is null;

    public string GetString(string column) => (string)NotNull(column);

    public int GetInt32(string column) => Convert.ToInt32(NotNull(column), CultureInfo.InvariantCulture);

    public double GetDouble(string column) => Convert.ToDouble(NotNull(column), CultureInfo.InvariantCulture);

    public decimal GetDecimal(string column) => Convert.ToDecimal(NotNull(column), CultureInfo.InvariantCulture);

    /// <summary>Reads a whole number of cents and returns dollars.</summary>
    public decimal GetMoney(string column) => Convert.ToDecimal(NotNull(column), CultureInfo.InvariantCulture) / 100m;

    public DateTime GetDateTime(string column) => ParseDate((string)NotNull(column));

    public DateTime? GetNullableDateTime(string column) => IsNull(column) ? null : GetDateTime(column);

    private object NotNull(string column) =>
        this[column] ?? throw new InvalidOperationException($"Column '{column}' is NULL in this row.");

    private static DateTime ParseDate(string text) =>
        DateTime.ParseExact(text, [DateFormat, "yyyy-MM-dd"], CultureInfo.InvariantCulture, DateTimeStyles.None);
}
