using System.Text.RegularExpressions;

// .NET's own names, because a developer of 2015 would look for these. The real classes read a file next to the program,
// and are not part of .NET in the browser.
namespace System.Configuration;

/// <summary>The settings in the App.config of the program that is running.</summary>
public static partial class ConfigurationManager
{
    public static SettingCollection AppSettings { get; private set; } = new([]);

    public static ConnectionStringCollection ConnectionStrings { get; private set; } = new([]);

    private static string? _config;

    /// <summary>Takes over the text of an App.config, or no settings at all. Returns the text from before.</summary>
    internal static string? Read(string? config)
    {
        var before = _config;
        _config = config;
        var text = Comment().Replace(config ?? "", "");
        AppSettings = new(Entries(text, "appSettings", "key", "value"));
        ConnectionStrings = new(Entries(text, "connectionStrings", "name", "connectionString"));
        return before;
    }

    private static Dictionary<string, string> Entries(string config, string section, string name, string value)
    {
        var entries = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var inside = Regex.Match(config, $"<{section}>(.*?)</{section}>", RegexOptions.Singleline).Groups[1].Value;
        foreach (Match entry in Regex.Matches(inside, "<add\\b([^>]*)/?>"))
        {
            var attributes = Attribute().Matches(entry.Groups[1].Value).ToDictionary(found => found.Groups[1].Value, found => Decode(found.Groups[2].Value));
            if (attributes.TryGetValue(name, out var key))
            {
                entries[key] = attributes.GetValueOrDefault(value, "");
            }
        }

        return entries;
    }

    private static string Decode(string text) =>
        text.Replace("&quot;", "\"").Replace("&lt;", "<").Replace("&gt;", ">").Replace("&amp;", "&");

    [GeneratedRegex("<!--.*?-->", RegexOptions.Singleline)]
    private static partial Regex Comment();

    [GeneratedRegex("([\\w.]+)\\s*=\\s*\"([^\"]*)\"")]
    private static partial Regex Attribute();
}

/// <summary>Settings by name. A name that is not there gives null.</summary>
public sealed class SettingCollection
{
    private readonly Dictionary<string, string> _entries;

    internal SettingCollection(Dictionary<string, string> entries) => _entries = entries;

    public string? this[string name] => _entries.GetValueOrDefault(name);
}

/// <summary>Connection strings by name. A name that is not there gives null.</summary>
public sealed class ConnectionStringCollection
{
    private readonly Dictionary<string, string> _entries;

    internal ConnectionStringCollection(Dictionary<string, string> entries) => _entries = entries;

    public ConnectionStringSettings? this[string name] =>
        _entries.TryGetValue(name, out var text) ? new ConnectionStringSettings(name, text) : null;
}

public sealed class ConnectionStringSettings
{
    internal ConnectionStringSettings(string name, string connectionString)
    {
        Name = name;
        ConnectionString = connectionString;
    }

    public string Name { get; }

    public string ConnectionString { get; }
}
