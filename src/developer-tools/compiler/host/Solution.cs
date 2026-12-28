using System.Collections.Immutable;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Emit;
using Microsoft.CodeAnalysis.Text;
using ThirdPrairie.Web;

namespace WorksOnMyMachine.Compiler;

/// <summary>One C# file. The text stays next to its tree, because comparing two texts is much faster than parsing one.</summary>
internal sealed record SourceFile(string Path, string Text, SyntaxTree Tree);

/// <summary>What the compiler made of a project. <c>Assembly</c> is null when the code has errors.</summary>
internal sealed record Output(byte[]? Assembly, byte[]? Symbols, ImmutableArray<Diagnostic> Diagnostics);

/// <summary>One .csproj file with the C# files in its folder. Remembers what the compiler found out about them.</summary>
internal sealed class Project(
    ProjectFile file, IReadOnlyList<SourceFile> files, IReadOnlyList<Project> references, PackagesInUse packages, CSharpCompilation compilation,
    EmitOptions? emitOptions = null)
{
    private static readonly EmitOptions EmitOptions = new(debugInformationFormat: DebugInformationFormat.PortablePdb);

    private ImmutableArray<Diagnostic>? _mistakes;
    private Output? _output;

    public ProjectFile File { get; } = file;
    public IReadOnlyList<SourceFile> Files { get; } = files;
    public IReadOnlyList<Project> References { get; } = references;
    public CSharpCompilation Compilation { get; } = compilation;

    /// <summary>The packages of this project and of all projects that it uses.</summary>
    public PackagesInUse Packages { get; } = packages;

    /// <summary>
    /// Only looks for mistakes. This is faster than a build. Without its packages, half of a project would be underlined,
    /// so what is wrong with the packages comes alone.
    /// </summary>
    public ImmutableArray<Diagnostic> Mistakes =>
        Packages.Problems.IsEmpty ? _output?.Diagnostics ?? (_mistakes ??= Compilation.GetDiagnostics()) : Packages.Problems;

    public Output Build()
    {
        if (_output is null && !Packages.Problems.IsEmpty)
        {
            _output = new Output(null, null, Packages.Problems);
        }
        else if (_output is null)
        {
            using var assembly = new MemoryStream();
            using var symbols = new MemoryStream();
            var result = Compilation.Emit(assembly, symbols, options: emitOptions ?? EmitOptions);
            _output = result.Success
                ? new Output(assembly.ToArray(), symbols.ToArray(), result.Diagnostics)
                : new Output(null, null, result.Diagnostics);
        }

        return _output;
    }
}

/// <summary>What a .csproj file says, as far as the game needs it.</summary>
internal sealed partial record ProjectFile(
    string Path, string Folder, string Name, bool IsProgram, IReadOnlyList<string> References, PackagesInUse Packages, string? Config)
{
    /// <summary>The code outside of every project. It can use all projects, and has no file of its own.</summary>
    public const string Loose = "";

    /// <summary>Reads a project with the two files next to it, if it has them.</summary>
    public static ProjectFile Read(string path, string text, string? config, string? packageList)
    {
        var folder = Address.FolderOf(path);
        text = WithoutComments(text);
        return new ProjectFile(
            path,
            folder,
            AssemblyName().Match(text) is { Success: true } name ? name.Groups[1].Value : System.IO.Path.GetFileNameWithoutExtension(path),
            OutputType().Match(text).Groups[1].Value.EndsWith("exe", StringComparison.OrdinalIgnoreCase),
            [.. Reference().Matches(text).Select(found => Address.Combine(folder, found.Groups[1].Value))],
            PackagesInUse.Read(path, text, Address.Combine(folder, "packages.config"), packageList is null ? null : WithoutComments(packageList)),
            config);
    }

    /// <summary>Every line and column stays where it is.</summary>
    private static string WithoutComments(string text) =>
        Comment().Replace(text, comment => string.Concat(comment.Value.Select(letter => letter == '\n' ? '\n' : ' ')));

    public bool Equals(ProjectFile? other) => other is not null && Path == other.Path && Name == other.Name && IsProgram == other.IsProgram
        && Config == other.Config && References.SequenceEqual(other.References) && Packages.Equals(other.Packages);

    public override int GetHashCode() => Path.GetHashCode(StringComparison.Ordinal);

    [GeneratedRegex("<!--.*?-->", RegexOptions.Singleline)]
    private static partial Regex Comment();

    [GeneratedRegex(@"<AssemblyName>\s*([\w.]+)\s*</AssemblyName>")]
    private static partial Regex AssemblyName();

    [GeneratedRegex(@"<OutputType>\s*(\w+)\s*</OutputType>")]
    private static partial Regex OutputType();

    [GeneratedRegex("<ProjectReference\\s+Include=\"([^\"]+)\"")]
    private static partial Regex Reference();
}

/// <summary>
/// Turns the files of the bank's repository into projects. Projects that did not change since a recent question are used
/// again, with everything that the compiler already knows about them. That is most of them: the player changes one file at a
/// time, and the test site and Studio ask about two versions of the same code in turn.
/// </summary>
internal sealed class Solution(IReadOnlyList<MetadataReference> framework)
{
    private const int Remembered = 4;

    public static readonly CSharpParseOptions ParseOptions = new(LanguageVersion.CSharp6, DocumentationMode.None);

    private static readonly CSharpCompilationOptions LibraryOptions =
        new(OutputKind.DynamicallyLinkedLibrary, optimizationLevel: OptimizationLevel.Debug, concurrentBuild: false);

    private readonly List<IReadOnlyList<Project>> _recent = [];

    /// <summary>All projects. Each comes after the projects that it uses.</summary>
    public IReadOnlyList<Project> Open(string[] names, string[] texts)
    {
        var all = names.Zip(texts).ToDictionary(file => file.First, file => file.Second);
        var definitions = names.Where(name => name.EndsWith(".csproj", StringComparison.OrdinalIgnoreCase))
            .Select(name => ProjectFile.Read(name, all[name], NextTo(name, "App.config"), NextTo(name, "packages.config")))
            .ToList();
        var code = names.Where(name => name.EndsWith(".cs", StringComparison.OrdinalIgnoreCase))
            .ToLookup(name => definitions.Where(project => name.StartsWith(project.Folder + "/", StringComparison.Ordinal)).MaxBy(project => project.Folder.Length)?.Path ?? ProjectFile.Loose);

        var known = _recent.SelectMany(projects => projects).ToList();
        var opened = new Dictionary<string, Project?>();
        var result = new List<Project>();
        foreach (var definition in definitions)
        {
            OpenProject(definition);
        }

        if (code.Contains(ProjectFile.Loose))
        {
            Add(new ProjectFile(ProjectFile.Loose, "", "Player", false, [.. result.Select(project => project.File.Path)], PackagesInUse.None, null), [.. result]);
        }

        _recent.Insert(0, result);
        if (_recent.Count > Remembered)
        {
            _recent.RemoveAt(Remembered);
        }

        return result;

        string? NextTo(string project, string name) => all.GetValueOrDefault(Address.Combine(Address.FolderOf(project), name));

        Project? OpenProject(ProjectFile definition)
        {
            if (!opened.TryGetValue(definition.Path, out var project))
            {
                opened[definition.Path] = null; // Two projects that use each other: the second one does not see the first.
                var references = definition.References
                    .Select(path => definitions.Find(other => other.Path.Equals(path, StringComparison.OrdinalIgnoreCase)))
                    .Select(other => other is null ? null : OpenProject(other)).OfType<Project>().ToList();
                opened[definition.Path] = project = Add(definition, references);
            }

            return project;
        }

        Project Add(ProjectFile definition, List<Project> references)
        {
            var project = Remember(definition, [.. code[definition.Path].Select(name => (name, all[name]))], references, known);
            result.Add(project);
            return project;
        }
    }

    private Project Remember(ProjectFile definition, List<(string Name, string Text)> code, List<Project> references, List<Project> known)
    {
        var versions = known.Where(project => project.File.Path == definition.Path).Distinct().ToList();
        var files = code.Select(file => versions.SelectMany(version => version.Files).FirstOrDefault(old => old.Path == file.Name && old.Text == file.Text)
            ?? new SourceFile(file.Name, file.Text, CSharpSyntaxTree.ParseText(SourceText.From(file.Text, Encoding.UTF8), ParseOptions, file.Name))).ToList();
        if (versions.Find(version => version.File.Equals(definition) && version.References.SequenceEqual(references) && version.Files.SequenceEqual(files)) is { } same)
        {
            return same;
        }

        var used = Everything(references).ToList();
        var packages = definition.Packages.With(definition, used);
        var trees = files.Select(file => file.Tree);
        // Reading what .NET itself offers takes long. A compilation that starts from an earlier one does not do it again.
        var compilation = versions.Find(version => version.File.Equals(definition) && version.References.SequenceEqual(references)) is { } earlier
            ? earlier.Compilation.RemoveAllSyntaxTrees().AddSyntaxTrees(trees)
            : CSharpCompilation.Create(
                definition.Name,
                trees,
                [.. framework, .. packages.All.Select(package => package.Reference), .. used.Select(reference => reference.Compilation.ToMetadataReference())],
                definition.IsProgram ? LibraryOptions.WithOutputKind(OutputKind.ConsoleApplication) : LibraryOptions);
        return new Project(definition, files, references, packages, compilation);
    }

    /// <summary>The projects and all that they use. The compiler needs those too, to know every type in a signature.</summary>
    private static IEnumerable<Project> Everything(IEnumerable<Project> projects) =>
        projects.SelectMany(project => Everything(project.References).Append(project)).Distinct();
}
