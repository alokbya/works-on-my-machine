// Compiles and runs C# 6 programs with the compiler that the game also uses. Input: a JSON list of {name, code, library}.
// The library is the code of a package that the program uses, or null. Output: "RESULT" and a JSON list of
// {name, errors, output}. Only csharp.test.ts uses this file.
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
byte[] Library(string code)
{
    var compilation = CSharpCompilation.Create("Library", [CSharpSyntaxTree.ParseText($"global using System; global using System.Collections.Generic; global using System.Linq; {code}")],
        references, new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary));
    using var bytes = new MemoryStream();
    var emitted = compilation.Emit(bytes);
    return emitted.Success ? bytes.ToArray() : throw new InvalidOperationException(string.Join("\n", emitted.Diagnostics));
}
foreach (var program in programs.EnumerateArray())
{
    var library = program.GetProperty("library").GetString() is { } code ? Library(code) : null;
    var tree = CSharpSyntaxTree.ParseText(program.GetProperty("code").GetString()!, new CSharpParseOptions(LanguageVersion.CSharp6), "Page.cs");
    var compilation = CSharpCompilation.Create("Page", [tree], library is null ? references : [.. references, MetadataReference.CreateFromImage(library)],
        new CSharpCompilationOptions(OutputKind.ConsoleApplication));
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
        // Each program has a place of its own, because two of them can use different versions of a package.
        var place = new AssemblyLoadContext(null);
        if (library is not null) { place.LoadFromStream(new MemoryStream(library)); }
        bytes.Position = 0;
        try { place.LoadFromStream(bytes).EntryPoint!.Invoke(null, null); }
        catch (TargetInvocationException e) { writer.WriteLine($"{e.InnerException!.GetType().Name}: {e.InnerException.Message}"); }
        finally { Console.SetOut(real); }
        output = writer.ToString();
    }
    results.Add(new() { ["name"] = program.GetProperty("name").GetString(), ["errors"] = errors, ["output"] = output });
}
Console.OutputEncoding = Encoding.UTF8;
Console.WriteLine("RESULT" + JsonSerializer.Serialize(results, new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping, TypeInfoResolver = new System.Text.Json.Serialization.Metadata.DefaultJsonTypeInfoResolver() }));
