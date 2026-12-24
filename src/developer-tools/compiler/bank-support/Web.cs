using System.Collections;
using System.Globalization;
using System.Reflection;
using System.Runtime.ExceptionServices;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;

namespace ThirdPrairie.Web;

/// <summary>
/// Says which address a method answers, such as "/customers/{id}". The method is public and static, returns a
/// <see cref="Page"/>, and has one parameter for each name in braces.
/// </summary>
[AttributeUsage(AttributeTargets.Method, AllowMultiple = true)]
public sealed class RouteAttribute : Attribute
{
    public RouteAttribute(string path)
    {
        Path = path;
    }

    public string Path { get; }
}

/// <summary>What the bank's app answers: a TSX file, and the data that becomes its props.</summary>
public sealed class Page
{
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
    public string ToJson() => PageJson.Write(Data);
}

/// <summary>The bank's app. Opens a page as the web server would.</summary>
public static class Site
{
    /// <summary>The bank's compiled code. Set by the compiler host before it runs anything.</summary>
    internal static Assembly? App { get; set; }

    public static Page Open(string path)
    {
        var app = App ?? throw new InvalidOperationException("The bank's app is not running.");
        var parts = Split(path);
        foreach (var method in app.GetTypes().SelectMany(type => type.GetMethods(BindingFlags.Public | BindingFlags.Static)))
        {
            foreach (var route in method.GetCustomAttributes<RouteAttribute>())
            {
                if (Match(Split(route.Path), parts, method.GetParameters()) is { } arguments)
                {
                    return Call(method, arguments);
                }
            }
        }

        return Page.NotFound();
    }

    private static string[] Split(string path) => path.Split('/', StringSplitOptions.RemoveEmptyEntries);

    private static object[]? Match(string[] route, string[] path, ParameterInfo[] parameters)
    {
        if (route.Length != path.Length)
        {
            return null;
        }

        var arguments = new object[parameters.Length];
        for (var i = 0; i < route.Length; i++)
        {
            if (route[i].StartsWith('{') && route[i].EndsWith('}'))
            {
                var name = route[i][1..^1];
                var parameter = Array.Find(parameters, p => p.Name == name)
                    ?? throw new InvalidOperationException($"The route needs a parameter named '{name}'.");
                if (parameter.ParameterType != typeof(int))
                {
                    arguments[parameter.Position] = path[i];
                }
                else if (int.TryParse(path[i], NumberStyles.None, CultureInfo.InvariantCulture, out var number))
                {
                    arguments[parameter.Position] = number;
                }
                else
                {
                    return null;
                }
            }
            else if (!string.Equals(route[i], path[i], StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }
        }

        return arguments;
    }

    private static Page Call(MethodInfo method, object[] arguments)
    {
        try
        {
            return method.Invoke(null, arguments) as Page ?? Page.NotFound();
        }
        catch (TargetInvocationException wrapper) when (wrapper.InnerException is not null)
        {
            // Throws the bank's own exception with its own stack trace.
            ExceptionDispatchInfo.Throw(wrapper.InnerException);
            throw;
        }
    }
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
            case DateTime moment: json.WriteStringValue(moment.ToString("yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture)); break;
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
