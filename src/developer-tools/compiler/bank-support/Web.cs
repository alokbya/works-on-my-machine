using System.Collections;
using System.Globalization;
using System.Reflection;
using System.Runtime.ExceptionServices;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;

namespace ThirdPrairie.Web;

/// <summary>What the bank's app answers: a TSX file, and the data that becomes its props.</summary>
public sealed class Page
{
    private string? _json;

    private Page(string? view, object? data)
    {
        View = view;
        Data = data;
    }

    /// <summary>The TSX file that draws the page. Null when the page does not exist.</summary>
    public string? View { get; }

    public object? Data { get; }

    public static Page Show(string view, object data) => new(view, data);

    public static Page NotFound() => new(null, null);

    /// <summary>The data as the page receives it.</summary>
    public string ToJson() => _json ?? PageJson.Write(Data);

    /// <summary>The same page as the server sends it: the file with its folder, and the data already written.</summary>
    internal Page Send(string view) => new(view, Data) { _json = PageJson.Write(Data) };
}

/// <summary>Writes the data of a page. Property names start with a small letter, as JavaScript expects.</summary>
internal static class PageJson
{
    private const int DeepestLevel = 16;

    public static string Write(object? data)
    {
        using var buffer = new MemoryStream();
        using (var json = new Utf8JsonWriter(buffer, new JsonWriterOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping }))
        {
            Write(json, data, 0);
        }

        return Encoding.UTF8.GetString(buffer.ToArray());
    }

    private static void Write(Utf8JsonWriter json, object? value, int level)
    {
        if (level > DeepestLevel)
        {
            throw new InvalidOperationException("The data of the page contains itself, so it never ends.");
        }

        switch (value)
        {
            case null: json.WriteNullValue(); break;
            case string text: json.WriteStringValue(text); break;
            case char letter: json.WriteStringValue(letter.ToString()); break;
            case bool flag: json.WriteBooleanValue(flag); break;
            case DateTime moment: json.WriteStringValue(moment.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture)); break;
            case Enum name: json.WriteStringValue(name.ToString()); break;
            case decimal money: json.WriteNumberValue(money); break;
            case double or float: json.WriteNumberValue(Convert.ToDouble(value, CultureInfo.InvariantCulture)); break;
            case int or long or short or byte or uint: json.WriteNumberValue(Convert.ToInt64(value, CultureInfo.InvariantCulture)); break;
            case IDictionary map:
                json.WriteStartObject();
                foreach (DictionaryEntry entry in map)
                {
                    json.WritePropertyName(entry.Key.ToString() ?? "");
                    Write(json, entry.Value, level + 1);
                }

                json.WriteEndObject();
                break;
            case IEnumerable list:
                json.WriteStartArray();
                foreach (var item in list)
                {
                    Write(json, item, level + 1);
                }

                json.WriteEndArray();
                break;
            default:
                json.WriteStartObject();
                foreach (var property in value.GetType().GetProperties().Where(p => p.CanRead && p.GetIndexParameters().Length == 0))
                {
                    json.WritePropertyName(char.ToLowerInvariant(property.Name[0]) + property.Name[1..]);
                    Write(json, Read(property, value), level + 1);
                }

                json.WriteEndObject();
                break;
        }
    }

    private static object? Read(PropertyInfo property, object owner)
    {
        try
        {
            return property.GetValue(owner);
        }
        catch (TargetInvocationException wrapper) when (wrapper.InnerException is not null)
        {
            ExceptionDispatchInfo.Throw(wrapper.InnerException);
            throw;
        }
    }
}
