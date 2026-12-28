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
    private readonly Dictionary<string, Package> _packages;
    private readonly Dictionary<string, Assembly> _loaded = [];
    private readonly Dictionary<Assembly, MetadataReader> _symbols = [];

    public RunningCode(IReadOnlyList<Project> projects)
    {
        _outputs = projects.ToDictionary(project => project.File.Name, project => project.Build());
        _packages = projects.SelectMany(project => project.Packages.All).Distinct().ToDictionary(package => package.Id);
        Assemblies = [.. projects.Select(project => LoadProject(project.File.Name))];
    }

    /// <summary>One for each project, in the same order.</summary>
    public new IReadOnlyList<Assembly> Assemblies { get; }

    /// <summary>The debug symbols of the bank's own code. Null for the code of .NET, of the bank's framework and of packages.</summary>
    public MetadataReader? SymbolsOf(Assembly assembly) => _symbols.GetValueOrDefault(assembly);

    /// <summary>.NET asks this when one assembly needs another.</summary>
    protected override Assembly? Load(AssemblyName assemblyName) =>
        assemblyName.Name is not { } name ? null
        : _outputs.ContainsKey(name) ? LoadProject(name)
        : _packages.TryGetValue(name, out var package) ? LoadPackage(package)
        : null;

    private Assembly LoadPackage(Package package)
    {
        if (!_loaded.TryGetValue(package.Id, out var assembly))
        {
            _loaded[package.Id] = assembly = LoadFromStream(new MemoryStream(package.Assembly));
        }

        return assembly;
    }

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
