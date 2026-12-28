using System.Collections.Immutable;
using System.Reflection;
using System.Reflection.Metadata;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using Microsoft.CodeAnalysis.Emit;
using Microsoft.CodeAnalysis.Text;

namespace WorksOnMyMachine.Compiler;

/// <summary>A line in one of the player's files, counted from 0, and the method or property around it.</summary>
internal sealed record CodeLine(string File, int Line, string Name);

/// <summary>
/// Which lines the tests reach (PPL-7). The C# compiler can do most of this by itself: next to each statement it writes
/// down that the program was there, and it adds a table of all these places to the assembly.
/// </summary>
internal static class Coverage
{
    /// <summary>The compiler looks for a class with this name, and calls it at the beginning of each method.</summary>
    private const string RecorderName = "Microsoft.CodeAnalysis.Runtime.Instrumentation";

    /// <summary>Keeps one list for each method that has run. The number is the method's row in the assembly's metadata.</summary>
    private const string Recorder = """
        namespace Microsoft.CodeAnalysis.Runtime
        {
            [System.Diagnostics.CodeAnalysis.ExcludeFromCodeCoverage] // Otherwise it would call itself.
            internal static class Instrumentation
            {
                public static readonly System.Collections.Generic.Dictionary<int, bool[]> Ran = new System.Collections.Generic.Dictionary<int, bool[]>();

                public static bool[] CreatePayload(System.Guid module, int method, int file, ref bool[] places, int count)
                {
                    if (places == null)
                    {
                        Ran[method] = places = new bool[count];
                    }

                    return places;
                }

                public static bool[] CreatePayload(System.Guid module, int method, int[] files, ref bool[] places, int count)
                {
                    return CreatePayload(module, method, 0, ref places, count);
                }

                public static void FlushPayload()
                {
                }
            }
        }
        """;

    private static readonly SyntaxTree RecorderFile = CSharpSyntaxTree.ParseText(Recorder, Solution.ParseOptions);

    private static readonly EmitOptions EmitOptions = new(
        debugInformationFormat: DebugInformationFormat.PortablePdb, instrumentationKinds: [InstrumentationKind.TestCoverage]);

    /// <summary>One place in the code, usually a statement.</summary>
    private readonly record struct Place(string File, LinePositionSpan Span, bool HasRun);

    /// <summary>Those of the changed files that are the bank's code, and not tests.</summary>
    public static IEnumerable<SourceFile> CodeIn(Project project, IEnumerable<string> changed) =>
        project.Files.Where(file => changed.Contains(file.Path) && !CodeReview.IsTest(project, file));

    /// <summary>The same project, whose code remembers where the program was.</summary>
    public static Project AddTo(Project project) =>
        new(project.File, project.Files, project.References, project.Packages, project.Compilation.AddSyntaxTrees(RecorderFile), EmitOptions);

    /// <summary>
    /// The first line in each method of the bank's code that no test reached. A line that ran only in part counts as reached, and so does one
    /// without any code, such as a brace. So whatever this returns has certainly not run. Properties that only pass a value on
    /// are left out, because nobody writes a test for them.
    /// </summary>
    /// <param name="assembly">From <see cref="AddTo"/>, after the tests.</param>
    /// <param name="lines">The player's own lines in each file, counted from 0.</param>
    public static IEnumerable<CodeLine> LinesNotRun(Project project, Assembly assembly, IReadOnlyDictionary<string, HashSet<int>> lines)
    {
        var files = CodeIn(project, lines.Keys).ToList();
        var places = files.Count > 0 ? PlacesIn(assembly) : [];
        foreach (var file in files)
        {
            var (text, own) = (file.Tree.GetText(), lines[file.Path]);
            var spans = places.Where(place => place.File == file.Path)
                .Select(place => (Span: text.Lines.GetTextSpan(place.Span), place.HasRun))
                .OrderBy(place => place.Span.Length)
                .ToList();
            var words = from token in file.Tree.GetRoot().DescendantTokens()
                        let around = spans.FirstOrDefault(place => place.Span.Contains(token.Span)) // The smallest one.
                        where around.Span.Length > 0
                        from line in LinesOf(token)
                        where own.Contains(line)
                        select (Line: line, Token: token, around.HasRun);
            foreach (var line in words.GroupBy(word => word.Line)
                .Where(line => line.All(word => !word.HasRun) && line.Any(word => !SyntaxFacts.IsPunctuation(word.Token.Kind())))
                .Select(line => (Line: line.Key, Member: MemberAround(line.First().Token)))
                .Where(line => line.Member is not PropertyDeclarationSyntax property || !OnlyPassesOn(property))
                .Select(line => new CodeLine(file.Path, line.Line, NameOf(line.Member)))
                .DistinctBy(line => line.Name))
            {
                yield return line;
            }
        }

        // A query is one text with many lines.
        static IEnumerable<int> LinesOf(SyntaxToken token)
        {
            var span = token.GetLocation().GetLineSpan();
            return Enumerable.Range(span.StartLinePosition.Line, span.EndLinePosition.Line - span.StartLinePosition.Line + 1);
        }
    }

    private static MemberDeclarationSyntax? MemberAround(SyntaxToken token) => token.Parent!.AncestorsAndSelf().OfType<MemberDeclarationSyntax>().FirstOrDefault();

    /// <summary><c>public int Id => _customer.Id;</c> has nothing but names in it.</summary>
    private static bool OnlyPassesOn(PropertyDeclarationSyntax property) => property.DescendantNodes().OfType<ExpressionSyntax>()
        .All(part => part is TypeSyntax or MemberAccessExpressionSyntax or ThisExpressionSyntax);

    private static string NameOf(MemberDeclarationSyntax? member) => member switch
    {
        MethodDeclarationSyntax method => method.Identifier.ValueText,
        PropertyDeclarationSyntax property => property.Identifier.ValueText,
        ConstructorDeclarationSyntax constructor => constructor.Identifier.ValueText,
        _ => "",
    };

    private static List<Place> PlacesIn(Assembly assembly)
    {
        var ran = (Dictionary<int, bool[]>)assembly.GetType(RecorderName)!.GetField("Ran")!.GetValue(null)!;
        using var table = new MemoryStream();
        using (var resource = assembly.GetManifestResourceStream("<DynamicAnalysisData>")!)
        {
            resource.CopyTo(table);
        }

        var result = new List<Place>();
        var methods = ReadTable(table.ToArray());
        for (var row = 1; row <= methods.Count; row++)
        {
            // The first place is the method as a whole.
            for (var index = 1; index < methods[row - 1].Length; index++)
            {
                var (file, span) = methods[row - 1][index];
                result.Add(new Place(file, span, ran.TryGetValue(row, out var places) && places[index]));
            }
        }

        return result;
    }

    /// <summary>
    /// Reads the compiler's table: for each method, its places. The compiler has a reader for it only in its own tests. The
    /// format is that of DynamicAnalysisDataWriter in Roslyn, and close to the one of debug symbols.
    /// </summary>
    private static unsafe List<ImmutableArray<(string File, LinePositionSpan Span)>> ReadTable(byte[] table)
    {
        fixed (byte* start = table)
        {
            var reader = new BlobReader(start, table.Length);
            if (reader.ReadUTF8(4) != "DAMD" || reader.ReadByte() != 0 || reader.ReadByte() != 2)
            {
                throw new InvalidOperationException("This version of the compiler writes another table of places.");
            }

            var (files, methods, guids, blobs) = (reader.ReadInt32(), reader.ReadInt32(), reader.ReadInt32(), reader.ReadInt32());
            var heap = start + table.Length - blobs;
            var names = new List<string>();
            for (var file = 0; file < files; file++)
            {
                names.Add(ReadName(heap, ReadIndex(ref reader, blobs)));
                ReadIndex(ref reader, guids); // The kind of checksum, and the checksum.
                ReadIndex(ref reader, blobs);
            }

            var result = new List<ImmutableArray<(string, LinePositionSpan)>>();
            for (var method = 0; method < methods; method++)
            {
                result.Add(ReadPlaces(Blob(heap, ReadIndex(ref reader, blobs)), names));
            }

            return result;
        }

        static int ReadIndex(ref BlobReader reader, int heapSize) => heapSize <= ushort.MaxValue ? reader.ReadUInt16() : reader.ReadInt32();

        static BlobReader Blob(byte* heap, int offset)
        {
            var length = new BlobReader(heap + offset, 4);
            var size = length.ReadCompressedInteger();
            return new BlobReader(heap + offset + length.Offset, size);
        }

        // "src/Core/Money.cs" is the character between the parts, and then the parts.
        static string ReadName(byte* heap, int offset)
        {
            var name = Blob(heap, offset);
            var separator = (char)name.ReadByte();
            var parts = new List<string>();
            while (name.RemainingBytes > 0)
            {
                var part = Blob(heap, name.ReadCompressedInteger());
                parts.Add(part.ReadUTF8(part.Length));
            }

            return string.Join(separator, parts);
        }
    }

    private static ImmutableArray<(string File, LinePositionSpan Span)> ReadPlaces(BlobReader reader, List<string> names)
    {
        var places = ImmutableArray.CreateBuilder<(string, LinePositionSpan)>();
        if (reader.Length == 0)
        {
            return places.ToImmutable();
        }

        var file = names[reader.ReadCompressedInteger() - 1];
        var start = (LinePosition?)null;
        while (reader.RemainingBytes > 0)
        {
            var lines = reader.ReadCompressedInteger();
            var columns = lines == 0 ? reader.ReadCompressedInteger() : reader.ReadCompressedSignedInteger();
            if (lines == 0 && columns == 0)
            {
                file = names[reader.ReadCompressedInteger() - 1]; // The method goes on in another file.
                continue;
            }

            start = start is { } last
                ? new LinePosition(last.Line + reader.ReadCompressedSignedInteger(), last.Character + reader.ReadCompressedSignedInteger())
                : new LinePosition(reader.ReadCompressedInteger(), reader.ReadCompressedInteger());
            places.Add((file, new LinePositionSpan(start.Value, new LinePosition(start.Value.Line + lines, start.Value.Character + columns))));
        }

        return places.ToImmutable();
    }
}
