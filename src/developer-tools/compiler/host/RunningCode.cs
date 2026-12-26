using System.Reflection;
using System.Reflection.Metadata;
using System.Runtime.Loader;

namespace WorksOnMyMachine.Compiler;

/// <summary>
/// The bank's compiled projects, loaded together to run once. Every run loads them again, so that nothing that the code kept
/// in a static field is left from the last run. That is also how it is when a program starts.
/// </summary>
internal sealed class RunningCode : AssemblyLoadContext
{
    private readonly Dictionary<string, Output> _outputs;
    private readonly Dictionary<string, Assembly> _loaded = [];
    private readonly Dictionary<Assembly, MetadataReader> _symbols = [];

    public RunningCode(IReadOnlyList<Project> projects)
    {
        _outputs = projects.ToDictionary(project => project.File.Name, project => project.Build());
        Assemblies = [.. projects.Select(project => LoadProject(project.File.Name))];
    }

    /// <summary>One for each project, in the same order.</summary>
    public new IReadOnlyList<Assembly> Assemblies { get; }

    /// <summary>The debug symbols of the bank's own code. Null for the code of .NET and of the bank's framework.</summary>
    public MetadataReader? SymbolsOf(Assembly assembly) => _symbols.GetValueOrDefault(assembly);

    /// <summary>.NET asks this when one assembly needs another.</summary>
    protected override Assembly? Load(AssemblyName assemblyName) =>
        assemblyName.Name is { } name && _outputs.ContainsKey(name) ? LoadProject(name) : null;

    private Assembly LoadProject(string name)
    {
        if (!_loaded.TryGetValue(name, out var assembly))
        {
            var (bytes, symbols, _) = _outputs[name];
            _loaded[name] = assembly = LoadFromStream(new MemoryStream(bytes!));
            _symbols[assembly] = MetadataReaderProvider.FromPortablePdbImage([.. symbols!]).GetMetadataReader();
        }

        return assembly;
    }
}
