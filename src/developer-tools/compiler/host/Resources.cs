namespace WorksOnMyMachine.Compiler;

/// <summary>The files that the build put into this program: what the bank's code compiles against, and its comments.</summary>
internal static class Resources
{
    /// <summary>All names in a folder, such as "ref/System.Linq.dll" in "ref/".</summary>
    public static IEnumerable<string> In(string folder) =>
        typeof(Resources).Assembly.GetManifestResourceNames().Where(name => name.StartsWith(folder, StringComparison.Ordinal));

    public static byte[] Read(string name)
    {
        using var stream = typeof(Resources).Assembly.GetManifestResourceStream(name)!;
        var bytes = new byte[stream.Length];
        stream.ReadExactly(bytes);
        return bytes;
    }
}
