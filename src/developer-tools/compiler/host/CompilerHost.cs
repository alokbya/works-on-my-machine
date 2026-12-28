using System.Collections.Immutable;
using System.Configuration;
using System.Globalization;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using ThirdPrairie.Data;
using ThirdPrairie.Web;

namespace WorksOnMyMachine.Compiler;

/// <summary>The calls that the worker makes. Each returns JSON text.</summary>
[SupportedOSPlatform("browser")]
public static partial class CompilerHost
{
    private static Solution _solution = new([]);
    private static IReadOnlyList<Project> _built = [];
    private static RunningCode? _tested;
    private static CodeDescription _descriptions = new(new Dictionary<string, IReadOnlyDictionary<string, string>>());

    /// <summary>Runs one SQL statement in the SQLite database that the worker holds.</summary>
    [JSImport("query", "bank-database")]
    [return: JSMarshalAs<JSType.Array<JSType.Any>>]
    private static partial object?[] QueryDatabase(
        string sql,
        [JSMarshalAs<JSType.Array<JSType.Any>>] object?[] arguments);

    [JSExport]
    internal static async Task Start()
    {
        // When Roslyn writes debug symbols it computes each file's checksum with Task.Run(...).Result. The browser has
        // one thread, so that wait fails with "Cannot wait on monitors on this runtime", unless .NET can run the task
        // on the spot. It can only do that after this thread has run at least one thread pool task, so run one here.
        await Task.Run(static () => { });

        BankDatabase.Executor = QueryDatabase;
        _solution = new Solution(LoadReferences());
        var framework = typeof(Page).Assembly.GetName();
        _descriptions = new CodeDescription(new Dictionary<string, IReadOnlyDictionary<string, string>>(Package.Shelf.Select(package => package.Comments))
        {
            [$"{framework.Name} {framework.Version}"] = CodeDescription.ReadComments(Encoding.UTF8.GetString(Resources.Read("doc/BankSupport.xml"))),
        });
    }

    /// <summary>Only looks for mistakes, for the code editor. This is faster than a build and runs nothing.</summary>
    [JSExport]
    internal static string Check(string[] names, string[] texts)
    {
        var projects = _solution.Open(names, texts);
        return WriteJson(json => WriteDiagnostics(json, projects.Select(project => (project, project.Mistakes))));
    }

    /// <summary>Names that fit at a position in one file. Lines and columns start at 1.</summary>
    [JSExport]
    internal static string Complete(string[] names, string[] texts, string file, int line, int column)
    {
        var (model, position) = FindPosition(names, texts, file, line, column);
        var suggestions = CodeCompletion.At(model, position);
        return WriteJson(json =>
        {
            json.WriteStartArray("completions");
            foreach (var (name, kind, signature, symbol, isOutdated) in suggestions)
            {
                json.WriteStartObject();
                json.WriteString("name", name);
                json.WriteString("kind", kind);
                json.WriteString("signature", signature);
                if (symbol is not null && _descriptions.Explain(symbol) is { Length: > 0 } documentation)
                {
                    json.WriteString("documentation", documentation);
                }

                if (isOutdated)
                {
                    json.WriteBoolean("outdated", true);
                }

                json.WriteEndObject();
            }

            json.WriteEndArray();
        });
    }

    /// <summary>The parameters of the call around a position. "signatures" is empty outside of a call.</summary>
    [JSExport]
    internal static string DescribeCall(string[] names, string[] texts, string file, int line, int column)
    {
        var (model, position) = FindPosition(names, texts, file, line, column);
        var call = CodeCompletion.CallAt(model, position);
        return WriteJson(json =>
        {
            json.WriteNumber("active", call?.Active ?? 0);
            json.WriteNumber("parameter", call?.Parameter ?? 0);
            json.WriteStartArray("signatures");
            foreach (var method in call?.Methods ?? [])
            {
                json.WriteStartObject();
                json.WriteString("label", CodeCompletion.Describe(method));
                json.WriteStartArray("parameters");
                foreach (var parameter in method.Parameters)
                {
                    json.WriteStringValue(CodeCompletion.Describe(parameter));
                }

                json.WriteEndArray();
                json.WriteEndObject();
            }

            json.WriteEndArray();
        });
    }

    /// <summary>Where the name at a position is written down. "file" is null for a name from .NET or from the bank's framework.</summary>
    [JSExport]
    internal static string FindDefinition(string[] names, string[] texts, string file, int line, int column)
    {
        var (model, position) = FindPosition(names, texts, file, line, column);
        var place = CodeNavigation.DefinitionAt(model, position);
        return WriteJson(json => WritePlace(json, place));
    }

    /// <summary>Every place in the solution that uses the name at a position. "name" is null if there is no name.</summary>
    [JSExport]
    internal static string FindReferences(string[] names, string[] texts, string file, int line, int column) =>
        Search(names, texts, file, line, column, (search, name, meaning) => search.References(name, meaning));

    /// <summary>The classes or methods that do the work behind the name at a position.</summary>
    [JSExport]
    internal static string FindImplementations(string[] names, string[] texts, string file, int line, int column) =>
        Search(names, texts, file, line, column, (search, _, meaning) => search.Implementations(meaning));

    /// <summary>The base classes and interfaces behind the name at a position.</summary>
    [JSExport]
    internal static string FindBases(string[] names, string[] texts, string file, int line, int column) =>
        Search(names, texts, file, line, column, (search, _, meaning) => search.Bases(meaning));

    /// <summary>What the name at a position is, for the player who holds the mouse over it. "signature" is null if there is no name.</summary>
    [JSExport]
    internal static string DescribeName(string[] names, string[] texts, string file, int line, int column)
    {
        var (model, position) = FindPosition(names, texts, file, line, column);
        var found = _descriptions.At(model, position);
        var place = found?.Name.GetLineSpan().Span;
        return WriteJson(json =>
        {
            json.WriteString("signature", found?.Signature);
            json.WriteString("documentation", found?.Documentation);
            json.WriteNumber("column", (place?.Start.Character ?? 0) + 1);
            json.WriteNumber("endColumn", (place?.End.Character ?? 0) + 1);
        });
    }

    /// <summary>
    /// What a colleague would ask about the change from the first version to the second one. <paramref name="lines"/> has
    /// the player's lines in each of the files <paramref name="changed"/>, as "0,4,5".
    /// </summary>
    [JSExport]
    internal static string Review(
        string[] oldNames, string[] oldTexts, string[] names, string[] texts, string[] changed, string[] lines, string[] customers, string failingTests)
    {
        var remarks = CodeReview.Read(_solution.Open(oldNames, oldTexts), _solution.Open(names, texts), ReadLines(changed, lines), customers, failingTests);
        return WriteJson(json =>
        {
            json.WriteStartArray("remarks");
            foreach (var (kind, file, line, name, other) in remarks)
            {
                json.WriteStartObject();
                json.WriteString("kind", kind);
                json.WriteString("file", file);
                json.WriteNumber("line", line);
                json.WriteString("name", name);
                json.WriteString("other", other);
                json.WriteEndObject();
            }

            json.WriteEndArray();
        });
    }

    /// <summary>
    /// Compiles the projects of these files once more. The next <see cref="RunTests"/> then remembers which lines it reaches,
    /// and <see cref="DescribeTests"/> tells.
    /// </summary>
    [JSExport]
    internal static void RememberLines(string[] changed)
    {
        _built = [.. _built.Select(project => Coverage.CodeIn(project, changed).Any() ? Coverage.AddTo(project) : project)];
        foreach (var project in _built)
        {
            project.Build(); // Now, because the player's code has only a few seconds once the tests start.
        }
    }

    /// <summary>
    /// After <see cref="RememberLines"/> and <see cref="RunTests"/>: the tests that the player wrote or changed, and the
    /// player's lines in the bank's code that no test reached.
    /// </summary>
    [JSExport]
    internal static string DescribeTests(string[] changed, string[] lines)
    {
        var own = ReadLines(changed, lines);
        var projects = _built.Zip(_tested!.Assemblies).Where(project => project.First.Files.Any(file => own.ContainsKey(file.Path))).ToList();
        return WriteJson(json =>
        {
            Write(json, "ownTests", projects.SelectMany(project => CodeReview.OwnTests(project.First, own)));
            Write(json, "notRun", projects.SelectMany(project => Coverage.LinesNotRun(project.First, project.Second, own)));
        });

        static void Write(Utf8JsonWriter json, string name, IEnumerable<CodeLine> found)
        {
            json.WriteStartArray(name);
            foreach (var line in found)
            {
                json.WriteStartObject();
                json.WriteString("file", line.File);
                json.WriteNumber("line", line.Line + 1);
                json.WriteString("name", line.Name);
                json.WriteEndObject();
            }

            json.WriteEndArray();
        }
    }

    /// <summary>
    /// The files that change when a limit moves by a step, such as "50000" by "-0.01": in the tests or in the rest of the
    /// code. Empty if there is no such number.
    /// </summary>
    [JSExport]
    internal static string MoveLimit(string[] names, string[] texts, bool inTests, string limit, string step)
    {
        var changed = MovedLimit.In(_solution.Open(names, texts), inTests, decimal.Parse(limit, CultureInfo.InvariantCulture), decimal.Parse(step, CultureInfo.InvariantCulture));
        return WriteJson(json =>
        {
            json.WriteStartObject("files");
            foreach (var (file, text) in changed)
            {
                json.WriteString(file, text);
            }

            json.WriteEndObject();
        });
    }

    /// <summary>
    /// Compiles every project. As usual, a project whose code has errors also stops the projects that use it. On success the
    /// result is ready for <see cref="RunTests"/> and <see cref="OpenPage"/>.
    /// </summary>
    [JSExport]
    internal static string Compile(string[] names, string[] texts)
    {
        var projects = _solution.Open(names, texts);
        var finished = new Dictionary<Project, bool>();
        foreach (var project in projects)
        {
            finished[project] = project.References.All(reference => finished[reference]) && project.Build().Assembly is not null;
        }

        var success = finished.Values.All(built => built);
        _built = success ? projects : [];
        return WriteJson(json =>
        {
            json.WriteBoolean("success", success);
            json.WriteStartArray("projects");
            foreach (var project in projects.Where(project => finished[project] && project.File.Path != ProjectFile.Loose))
            {
                json.WriteStringValue($"{project.File.Name}{(project.File.IsProgram ? ".exe" : ".dll")}");
            }

            json.WriteEndArray();
            WriteDiagnostics(json, projects.Where(project => project.References.All(reference => finished[reference]))
                .Select(project => (project, project.Build().Diagnostics)));
        });
    }

    /// <summary>
    /// Runs the [Test] methods in the last successful build: every one, or only these. A name in `only` is a test, such as
    /// "DayTests.Adds", or a whole class, such as "DayTests".
    /// </summary>
    [JSExport]
    internal static string RunTests(string[] only)
    {
        var code = _tested = Load();
        var results = new List<TestResult>();
        var skipped = 0;
        foreach (var (project, assembly) in _built.Zip(code.Assemblies))
        {
            ConfigurationManager.Read(project.File.Config); // Tests have the App.config of their own project.
            var (ran, others) = TestRunner.Run(assembly, only);
            results.AddRange(ran);
            skipped += others;
        }

        return WriteJson(json =>
        {
            json.WriteBoolean("success", results.Count > 0 && results.All(r => r.Failure is null));
            json.WriteNumber("skipped", skipped);
            json.WriteStartArray("tests");
            foreach (var test in results)
            {
                json.WriteStartObject();
                json.WriteString("name", test.Name);
                WriteCrash(json, test.Failure, code);
                json.WriteString("output", test.Output);
                json.WriteEndObject();
            }

            json.WriteEndArray();
        });
    }

    /// <summary>Opens one page of the bank's app in the last successful build. The answer has the shape of SiteResponse.</summary>
    [JSExport]
    internal static string OpenPage(string path)
    {
        var code = Load();
        Page? page = null;
        var data = "";
        var (failure, output) = TestRunner.Listen(() =>
        {
            page = Site.Open(path);
            data = page.ToJson(); // Reads the page's data, so the bank's code can still throw here.
        });

        return WriteJson(json =>
        {
            json.WriteString("output", output);
            if (failure is not null)
            {
                json.WriteString("kind", "crashed");
                WriteCrash(json, failure, code);
            }
            else if (page!.View is null)
            {
                json.WriteString("kind", "not found");
            }
            else
            {
                json.WriteString("kind", "page");
                json.WriteString("view", page.View);
                json.WritePropertyName("data");
                json.WriteRawValue(data);
            }
        });
    }

    /// <summary>Loads the last build, and says to the bank's framework which project is the server.</summary>
    private static RunningCode Load()
    {
        if (_built.Count == 0)
        {
            throw new InvalidOperationException("Nothing has been compiled yet.");
        }

        var code = new RunningCode(_built);
        var programs = _built.Zip(code.Assemblies).Where(project => project.First.File.IsProgram).ToList();
        Site.Program = programs is [var (project, assembly), ..] ? new WebProgram(assembly.EntryPoint!, project.File.Folder, project.File.Config) : null;
        Site.OldApp = code.Assemblies[^1];
        return code;
    }

    /// <summary>The player's lines in each file, counted from 0. They arrive as "0,4,5".</summary>
    private static Dictionary<string, HashSet<int>> ReadLines(string[] changed, string[] lines) =>
        changed.Zip(lines).ToDictionary(file => file.First, file => file.Second.Split(',').Select(int.Parse).ToHashSet());

    private static string Search(
        string[] names, string[] texts, string file, int line, int column, Func<CodeSearch, SyntaxToken, ISymbol, FoundNames> search)
    {
        var projects = _solution.Open(names, texts);
        var (model, position) = FindPosition(projects, file, line, column);
        var found = CodeNavigation.NameAt(model, position) is var (name, meaning) && meaning is not IErrorTypeSymbol
            ? search(new CodeSearch(projects), name, meaning)
            : null;
        return WriteJson(json =>
        {
            json.WriteString("name", found?.Name);
            json.WriteString("elsewhere", found?.Elsewhere);
            json.WriteStartArray("places");
            foreach (var (location, isDefinition) in found?.Places ?? [])
            {
                json.WriteStartObject();
                WritePlace(json, location);
                json.WriteBoolean("isDefinition", isDefinition);
                json.WriteEndObject();
            }

            json.WriteEndArray();
        });
    }

    private static void WritePlace(Utf8JsonWriter json, Location? location)
    {
        var place = location?.GetLineSpan();
        json.WriteString("file", place?.Path);
        json.WriteNumber("line", (place?.StartLinePosition.Line ?? 0) + 1);
        json.WriteNumber("column", (place?.StartLinePosition.Character ?? 0) + 1);
        json.WriteNumber("endColumn", (place?.EndLinePosition.Character ?? 0) + 1);
    }

    private static (SemanticModel Model, int Position) FindPosition(string[] names, string[] texts, string file, int line, int column) =>
        FindPosition(_solution.Open(names, texts), file, line, column);

    private static (SemanticModel Model, int Position) FindPosition(IReadOnlyList<Project> projects, string file, int line, int column)
    {
        var (compilation, tree) = projects
            .SelectMany(project => project.Files.Select(source => (project.Compilation, source.Tree)))
            .Single(source => source.Tree.FilePath == file);
        var found = tree.GetText().Lines[line - 1];
        return (compilation.GetSemanticModel(tree), Math.Min(found.Start + column - 1, found.End));
    }

    private static List<MetadataReference> LoadReferences() =>
        [.. Resources.In("ref/").Select(name => MetadataReference.CreateFromImage(Resources.Read(name)))];

    /// <summary>Writes "crash": null, or the exception with the player's own files and lines.</summary>
    private static void WriteCrash(Utf8JsonWriter json, Exception? failure, RunningCode code)
    {
        if (failure is null)
        {
            json.WriteNull("crash");
            return;
        }

        json.WriteStartObject("crash");
        json.WriteString("exception", failure.GetType().Name);
        json.WriteString("message", failure.Message);
        json.WriteString("stackTrace", PlayerStackTrace.Describe(failure, code));
        json.WriteEndObject();
    }

    private static void WriteDiagnostics(Utf8JsonWriter json, IEnumerable<(Project Project, ImmutableArray<Diagnostic> Diagnostics)> found)
    {
        json.WriteStartArray("diagnostics");
        foreach (var (project, diagnostics) in found)
        {
            foreach (var diagnostic in diagnostics.Where(d => d.Severity >= DiagnosticSeverity.Warning))
            {
                WriteDiagnostic(json, project, diagnostic);
            }
        }

        json.WriteEndArray();
    }

    private static void WriteDiagnostic(Utf8JsonWriter json, Project project, Diagnostic diagnostic)
    {
        var span = diagnostic.Location.GetLineSpan();
        json.WriteStartObject();
        json.WriteString("code", diagnostic.Id);
        json.WriteString("severity", diagnostic.Severity == DiagnosticSeverity.Error ? "error" : "warning");
        json.WriteString("message", diagnostic.GetMessage(CultureInfo.InvariantCulture));
        // Some mistakes are in no file, such as a program without a Main method.
        json.WriteString("file", string.IsNullOrEmpty(span.Path) ? project.File.Path : span.Path);
        json.WriteNumber("line", span.StartLinePosition.Line + 1);
        json.WriteNumber("column", span.StartLinePosition.Character + 1);
        json.WriteEndObject();
    }

    private static string WriteJson(Action<Utf8JsonWriter> writeProperties)
    {
        using var buffer = new MemoryStream();
        using (var json = new Utf8JsonWriter(buffer))
        {
            json.WriteStartObject();
            writeProperties(json);
            json.WriteEndObject();
        }

        return Encoding.UTF8.GetString(buffer.GetBuffer(), 0, (int)buffer.Length);
    }
}
