using System.ComponentModel;
using System.Reflection;

namespace ThirdPrairie.Web;

/// <summary>Says which address a method answers.</summary>
/// <remarks>
/// Only for days that began before December 25, 2026, when the bank's code was one folder without a Program.cs. Those days
/// keep their files, and still have to run.
/// </remarks>
[AttributeUsage(AttributeTargets.Method, AllowMultiple = true)]
[EditorBrowsable(EditorBrowsableState.Never)]
public sealed class RouteAttribute(string path) : Attribute
{
    public string Path { get; } = path;
}

internal static class OldRoutes
{
    public static Page Open(Assembly app, string path)
    {
        var parts = Address.Split(path);
        foreach (var method in app.GetTypes().SelectMany(type => type.GetMethods(BindingFlags.Public | BindingFlags.Static)))
        {
            foreach (var route in method.GetCustomAttributes<RouteAttribute>())
            {
                if (Address.Match(Address.Split(route.Path), parts) is { } values && Address.Bind(values, method.GetParameters()) is { } arguments)
                {
                    return Address.Call(method, null, arguments);
                }
            }
        }

        return Page.NotFound();
    }
}
