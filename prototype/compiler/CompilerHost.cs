using System.Diagnostics;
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

namespace WorksOnMyMachine.Compiler;

/// <summary>The three calls that the worker makes. Each returns JSON text.</summary>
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

    /// <summary>Compiles the given files as one project. On success the result is ready for <see cref="RunTests"/>.</summary>
    [JSExport]
    internal static string Compile(string[] names, string[] texts)
    {
        var clock = Stopwatch.StartNew();
        _playerAssembly = null;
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
        }

        return WriteJson(json =>
        {
            json.WriteBoolean("success", result.Success);
            json.WriteNumber("milliseconds", clock.Elapsed.TotalMilliseconds);
            json.WriteStartArray("diagnostics");
            foreach (var diagnostic in result.Diagnostics.Where(d => d.Severity >= DiagnosticSeverity.Warning))
            {
                WriteDiagnostic(json, diagnostic);
            }

            json.WriteEndArray();
        });
    }

    /// <summary>Runs every [Test] method in the last successful build.</summary>
    [JSExport]
    internal static string RunTests()
    {
        var assembly = _playerAssembly ?? throw new InvalidOperationException("Nothing has been compiled yet.");
        var clock = Stopwatch.StartNew();
        var symbols = _playerSymbols!.GetMetadataReader();
        var results = TestRunner.RunAll(assembly);
        return WriteJson(json =>
        {
            json.WriteBoolean("success", results.Count > 0 && results.All(r => r.Failure is null));
            json.WriteNumber("milliseconds", clock.Elapsed.TotalMilliseconds);
            json.WriteStartArray("tests");
            foreach (var test in results)
            {
                json.WriteStartObject();
                json.WriteString("name", test.Name);
                json.WriteBoolean("passed", test.Failure is null);
                json.WriteString("exception", test.Failure?.GetType().Name);
                json.WriteString("message", test.Failure?.Message);
                json.WriteString("stackTrace", test.Failure is null ? null : PlayerStackTrace.Describe(test.Failure, assembly, symbols));
                json.WriteString("output", test.Output);
                json.WriteEndObject();
            }

            json.WriteEndArray();
        });
    }

    /// <summary>Reuses the previous compilation, so that only files whose text changed are parsed again.</summary>
    private static CSharpCompilation UpdateFiles(CSharpCompilation compilation, string[] names, string[] texts)
    {
        var previous = compilation.SyntaxTrees.ToDictionary(tree => tree.FilePath);
        var current = new List<SyntaxTree>(names.Length);
        for (var i = 0; i < names.Length; i++)
        {
            var text = SourceText.From(texts[i], Encoding.UTF8);
            current.Add(previous.TryGetValue(names[i], out var tree) && tree.GetText().ContentEquals(text)
                ? tree
                : CSharpSyntaxTree.ParseText(text, ParseOptions, names[i]));
        }

        return compilation.RemoveAllSyntaxTrees().AddSyntaxTrees(current);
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
