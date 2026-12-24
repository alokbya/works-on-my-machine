// Compiles and runs C# 6 programs with the compiler that the game also uses. Input: a JSON list of {name, code}.
// Output: "RESULT" and a JSON list of {name, errors, output}. Only csharp.test.ts uses this file.
#:package Microsoft.CodeAnalysis.CSharp@5.13.0
#:property PublishAot=false
#:property InvariantGlobalization=false
using System.Globalization;
using System.Reflection;
using System.Runtime.Loader;
using System.Text;
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;

CultureInfo.DefaultThreadCurrentCulture = CultureInfo.CurrentCulture = new CultureInfo("en-US");
var references = ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
    .Where(p => Path.GetFileName(p).StartsWith("System.") && !p.Contains("CodeAnalysis"))
    .Select(p => (MetadataReference)MetadataReference.CreateFromFile(p)).ToList();
var programs = JsonDocument.Parse(Console.OpenStandardInput()).RootElement;
var results = new List<Dictionary<string, object?>>();
foreach (var program in programs.EnumerateArray())
{
    var tree = CSharpSyntaxTree.ParseText(program.GetProperty("code").GetString()!, new CSharpParseOptions(LanguageVersion.CSharp6), "Page.cs");
    var compilation = CSharpCompilation.Create("Page", [tree], references, new CSharpCompilationOptions(OutputKind.ConsoleApplication));
    using var bytes = new MemoryStream();
    var emitted = compilation.Emit(bytes);
    var errors = emitted.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error)
        .Select(d => $"{d.Id}: {d.GetMessage(CultureInfo.InvariantCulture)}").ToList();
    string output = "";
    if (emitted.Success)
    {
        var real = Console.Out;
        using var writer = new StringWriter { NewLine = "\n" };
        Console.SetOut(writer);
        try { Assembly.Load(bytes.ToArray()).EntryPoint!.Invoke(null, null); }
        catch (TargetInvocationException e) { writer.WriteLine($"{e.InnerException!.GetType().Name}: {e.InnerException.Message}"); }
        finally { Console.SetOut(real); }
        output = writer.ToString();
    }
    results.Add(new() { ["name"] = program.GetProperty("name").GetString(), ["errors"] = errors, ["output"] = output });
}
Console.OutputEncoding = Encoding.UTF8;
Console.WriteLine("RESULT" + JsonSerializer.Serialize(results, new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping, TypeInfoResolver = new System.Text.Json.Serialization.Metadata.DefaultJsonTypeInfoResolver() }));
