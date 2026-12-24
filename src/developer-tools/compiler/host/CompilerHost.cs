using System.Globalization;
using System.Reflection;
using System.Reflection.Metadata;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Emit;
using Microsoft.CodeAnalysis.Text;
using ThirdPrairie.Data;
using ThirdPrairie.Web;

namespace WorksOnMyMachine.Compiler;

/// <summary>The calls that the worker makes. Each returns JSON text.</summary>
[SupportedOSPlatform("browser")]
public static partial class CompilerHost
{
    private static readonly CSharpParseOptions ParseOptions =
        new(LanguageVersion.CSharp6, DocumentationMode.None);

    private static readonly CSharpCompilationOptions CompilationOptions =
        new(OutputKind.DynamicallyLinkedLibrary, optimizationLevel: OptimizationLevel.Debug, concurrentBuild: false);

    private static readonly EmitOptions EmitOptions = new(debugInformationFormat: DebugInformationFormat.PortablePdb);

    private static CSharpCompilation? _compilation;
    private static Assembly? _playerAssembly;
    private static MetadataReaderProvider? _playerSymbols;
    private static int _buildNumber;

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
        _compilation = CSharpCompilation.Create("Player", references: LoadReferences(), options: CompilationOptions);
    }

    /// <summary>Only looks for mistakes, for the code editor. This is faster than a build and runs nothing.</summary>
    [JSExport]
    internal static string Check(string[] names, string[] texts)
    {
        _compilation = UpdateFiles(_compilation!, names, texts);
        var diagnostics = _compilation.GetDiagnostics();
        return WriteJson(json => WriteDiagnostics(json, diagnostics));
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
            foreach (var (name, kind, signature) in suggestions)
            {
                json.WriteStartObject();
                json.WriteString("name", name);
                json.WriteString("kind", kind);
                json.WriteString("signature", signature);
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

    /// <summary>
    /// Compiles the given files as one project. On success the result is ready for <see cref="RunTests"/> and
    /// <see cref="OpenPage"/>.
    /// </summary>
    [JSExport]
    internal static string Compile(string[] names, string[] texts)
    {
        _playerAssembly = null;
        Site.App = null;
        _compilation = UpdateFiles(_compilation!, names, texts)
            .WithAssemblyName($"Player{++_buildNumber}");

        using var assemblyBytes = new MemoryStream();
        using var symbolBytes = new MemoryStream();
        var result = _compilation.Emit(assemblyBytes, symbolBytes, options: EmitOptions);
        if (result.Success)
        {
            _playerAssembly = Assembly.Load(assemblyBytes.ToArray());
            _playerSymbols?.Dispose();
            _playerSymbols = MetadataReaderProvider.FromPortablePdbImage([.. symbolBytes.ToArray()]);
            Site.App = _playerAssembly;
        }

        return WriteJson(json =>
        {
            json.WriteBoolean("success", result.Success);
            WriteDiagnostics(json, result.Diagnostics);
        });
    }

    /// <summary>Runs every [Test] method in the last successful build.</summary>
    [JSExport]
    internal static string RunTests()
    {
        var assembly = _playerAssembly ?? throw new InvalidOperationException("Nothing has been compiled yet.");
        var symbols = _playerSymbols!.GetMetadataReader();
        var results = TestRunner.RunAll(assembly);
        return WriteJson(json =>
        {
            json.WriteBoolean("success", results.Count > 0 && results.All(r => r.Failure is null));
            json.WriteStartArray("tests");
            foreach (var test in results)
            {
                json.WriteStartObject();
                json.WriteString("name", test.Name);
                WriteCrash(json, test.Failure, assembly, symbols);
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
        var assembly = _playerAssembly ?? throw new InvalidOperationException("Nothing has been compiled yet.");
        Page? page = null;
        var data = "";
        Exception? failure = null;
        try
        {
            page = Site.Open(path);
            data = page.ToJson(); // Reads the page's data, so the bank's code can still throw here.
        }
        catch (Exception exception)
        {
            failure = exception;
        }

        return WriteJson(json =>
        {
            if (failure is not null)
            {
                json.WriteString("kind", "crashed");
                WriteCrash(json, failure, assembly, _playerSymbols!.GetMetadataReader());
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

    private static (SemanticModel Model, int Position) FindPosition(string[] names, string[] texts, string file, int line, int column)
    {
        _compilation = UpdateFiles(_compilation!, names, texts);
        var tree = _compilation.SyntaxTrees.Single(candidate => candidate.FilePath == file);
        var found = tree.GetText().Lines[line - 1];
        return (_compilation.GetSemanticModel(tree), Math.Min(found.Start + column - 1, found.End));
    }

    /// <summary>
    /// Reuses the previous compilation, so that only files whose text changed are parsed again. When nothing changed, the
    /// compiler also remembers what it found out about the code. Studio asks about the same text more than once.
    /// </summary>
    private static CSharpCompilation UpdateFiles(CSharpCompilation compilation, string[] names, string[] texts)
    {
        var previous = compilation.SyntaxTrees.ToDictionary(tree => tree.FilePath);
        var current = new List<SyntaxTree>(names.Length);
        var changed = previous.Count != names.Length;
        for (var i = 0; i < names.Length; i++)
        {
            var text = SourceText.From(texts[i], Encoding.UTF8);
            if (previous.TryGetValue(names[i], out var tree) && tree.GetText().ContentEquals(text))
            {
                current.Add(tree);
            }
            else
            {
                current.Add(CSharpSyntaxTree.ParseText(text, ParseOptions, names[i]));
                changed = true;
            }
        }

        return changed ? compilation.RemoveAllSyntaxTrees().AddSyntaxTrees(current) : compilation;
    }

    private static List<MetadataReference> LoadReferences()
    {
        var host = typeof(CompilerHost).Assembly;
        var references = new List<MetadataReference>();
        foreach (var name in host.GetManifestResourceNames().Where(n => n.StartsWith("ref/", StringComparison.Ordinal)))
        {
            using var stream = host.GetManifestResourceStream(name)!;
            references.Add(MetadataReference.CreateFromStream(stream));
        }

        return references;
    }

    /// <summary>Writes "crash": null, or the exception with the player's own files and lines.</summary>
    private static void WriteCrash(Utf8JsonWriter json, Exception? failure, Assembly assembly, MetadataReader symbols)
    {
        if (failure is null)
        {
            json.WriteNull("crash");
            return;
        }

        json.WriteStartObject("crash");
        json.WriteString("exception", failure.GetType().Name);
        json.WriteString("message", failure.Message);
        json.WriteString("stackTrace", PlayerStackTrace.Describe(failure, assembly, symbols));
        json.WriteEndObject();
    }

    private static void WriteDiagnostics(Utf8JsonWriter json, IEnumerable<Diagnostic> diagnostics)
    {
        json.WriteStartArray("diagnostics");
        foreach (var diagnostic in diagnostics.Where(d => d.Severity >= DiagnosticSeverity.Warning))
        {
            WriteDiagnostic(json, diagnostic);
        }

        json.WriteEndArray();
    }

    private static void WriteDiagnostic(Utf8JsonWriter json, Diagnostic diagnostic)
    {
        var span = diagnostic.Location.GetLineSpan();
        json.WriteStartObject();
        json.WriteString("code", diagnostic.Id);
        json.WriteString("severity", diagnostic.Severity == DiagnosticSeverity.Error ? "error" : "warning");
        json.WriteString("message", diagnostic.GetMessage(CultureInfo.InvariantCulture));
        json.WriteString("file", span.Path);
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
