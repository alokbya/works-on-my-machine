using System.Text.RegularExpressions;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace WorksOnMyMachine.Compiler;

/// <summary>Something in a change that a colleague would ask about. <c>Other</c> is the second method, when one is a copy.</summary>
internal sealed record Remark(string Kind, string File, int Line, string Name = "", string Other = "");

/// <summary>
/// Compares two versions of the bank's code, and finds what Marcus would ask about (PPL-7). It only reports what the
/// compiler knows for certain, such as who calls a method. Whether code is elegant is not one of those things.
/// </summary>
internal static partial class CodeReview
{
    /// <summary>Two methods with fewer words than this look alike by chance.</summary>
    private const int LongEnoughToBeACopy = 40;

    /// <summary>These say that the code is wrong. Whoever catches them hides the mistake.</summary>
    private static readonly HashSet<string> Mistakes =
        ["Exception", "SystemException", "NullReferenceException", "InvalidOperationException", "IndexOutOfRangeException", "ArgumentException", "ArgumentNullException", "FormatException"];

    /// <summary>One file with the lines that the player wrote, counted from 0.</summary>
    private sealed record Change(SourceFile File, SourceFile? Before, HashSet<int> Lines, bool IsTest)
    {
        public SyntaxNode Root { get; } = File.Tree.GetRoot();

        public bool Has(SyntaxToken token) => Lines.Contains(LineOf(token.GetLocation()));

        public Remark Ask(string kind, Location place, string name = "", string other = "") => Ask(kind, LineOf(place), name, other);

        /// <param name="line">Counted from 0. Marcus counts from 1.</param>
        public Remark Ask(string kind, int line, string name = "", string other = "") => new(kind, File.Path, line + 1, name, other);
    }

    /// <param name="lines">The player's own lines in each file, counted from 0. Files without any are left out.</param>
    /// <param name="names">Names in the ticket. A fix that knows one of them only works for that customer.</param>
    /// <param name="failingTests">The file with the tests that the ticket came with, or an empty text.</param>
    public static IReadOnlyList<Remark> Read(
        IReadOnlyList<Project> before, IReadOnlyList<Project> after, IReadOnlyDictionary<string, HashSet<int>> lines, string[] names, string failingTests)
    {
        var old = before.SelectMany(project => project.Files).ToDictionary(file => file.Path);
        var changes = after.SelectMany(project => project.Files.Select(file => (Project: project, File: file)))
            .Where(source => lines.ContainsKey(source.File.Path))
            .Select(source => new Change(source.File, old.GetValueOrDefault(source.File.Path), lines[source.File.Path], IsTest(source.Project, source.File)))
            .ToList();
        var code = changes.Where(change => !change.IsTest).ToList();
        return
        [
            .. TestsThatChanged(old, after, failingTests),
            .. code.SelectMany(SwallowedMistakes),
            .. code.SelectMany(change => ValuesFromTheTicket(change, names)),
            .. NewMethods(before, code).SelectMany(method => Callers(method.Change, method.Method, after)),
            .. NewMethods(before, code).SelectMany(method => Copies(method.Change, method.Method, after)),
            .. code.SelectMany(change => DebugOutput(change, after)),
            .. changes.SelectMany(CommentedOutCode),
            .. code.Count > 0 && code.Count == changes.Count ? [new Remark("no test", code[0].File.Path, 1)] : Array.Empty<Remark>(),
        ];
    }

    /// <summary>The tests that have at least one of the player's lines.</summary>
    /// <param name="lines">As in <see cref="Read"/>.</param>
    public static IEnumerable<CodeLine> OwnTests(Project project, IReadOnlyDictionary<string, HashSet<int>> lines) =>
        from file in project.Files
        where lines.ContainsKey(file.Path)
        from test in Tests(file.Tree.GetRoot())
        let place = test.GetLocation().GetLineSpan()
        where lines[file.Path].Any(line => line >= place.StartLinePosition.Line && line <= place.EndLinePosition.Line)
        select new CodeLine(file.Path, LineOf(test.Identifier.GetLocation()), test.Identifier.ValueText);

    /// <summary>Methods that the older version does not have. One with another name or another number of parameters is new, too.</summary>
    private static IEnumerable<(Change Change, MethodDeclarationSyntax Method)> NewMethods(IReadOnlyList<Project> before, List<Change> code)
    {
        var known = before.SelectMany(project => project.Files).SelectMany(file => Methods(file.Tree.GetRoot())).Select(KeyOf).ToHashSet();
        return code.SelectMany(change => Methods(change.Root)
            .Where(method => method.Parent is not InterfaceDeclarationSyntax && change.Has(method.Identifier) && !known.Contains(KeyOf(method)))
            .Select(method => (change, method)));
    }

    private static IEnumerable<Remark> TestsThatChanged(Dictionary<string, SourceFile> old, IReadOnlyList<Project> after, string failingTests)
    {
        var now = after.SelectMany(project => project.Files).ToList();
        var testsNow = now.SelectMany(file => Tests(file.Tree.GetRoot())).ToLookup(KeyOf);
        var testsBefore = old.Values.SelectMany(file => Tests(file.Tree.GetRoot()).Select(test => (File: file, Test: test))).ToList();
        // A test with a new name is not gone.
        if (testsNow.Count < testsBefore.Count && testsBefore.Find(test => !testsNow.Contains(KeyOf(test.Test))) is { Test: { } gone } lost)
        {
            yield return new Remark("test removed", lost.File.Path, 1, gone.Identifier.ValueText);
        }

        foreach (var (file, test) in testsBefore.Where(test => test.File.Path == failingTests))
        {
            // One more check in the same test is welcome.
            if (testsNow[KeyOf(test)].FirstOrDefault() is { } same && StatementsOf(test).Except(StatementsOf(same)).Any())
            {
                yield return new Remark("test changed", file.Path, LineOf(same.Identifier.GetLocation()) + 1, test.Identifier.ValueText);
            }
        }

        static IEnumerable<string> StatementsOf(MethodDeclarationSyntax test) =>
            test.DescendantNodes().OfType<StatementSyntax>().Where(statement => statement is not BlockSyntax).Select(statement => statement.NormalizeWhitespace().ToString());
    }

    private static IEnumerable<Remark> SwallowedMistakes(Change change) =>
        from clause in change.Root.DescendantNodes().OfType<CatchClauseSyntax>()
        where change.Has(clause.CatchKeyword)
        let type = clause.Declaration?.Type.ToString().Split('.')[^1]
        let variable = clause.Declaration?.Identifier.ValueText
        where clause.Block.Statements.Count == 0 || type is null || Mistakes.Contains(type)
        where !clause.Block.DescendantNodes().Any(node => node is ThrowStatementSyntax)
            && !(variable is { Length: > 0 } && clause.Block.DescendantTokens().Any(token => token.ValueText == variable))
        select change.Ask("swallowed", clause.CatchKeyword.GetLocation(), type ?? "Exception");

    private static IEnumerable<Remark> ValuesFromTheTicket(Change change, string[] names)
    {
        var before = string.Join('\n', change.Before?.Tree.GetRoot().DescendantTokens().Where(IsText).Select(token => token.Text) ?? []);
        foreach (var token in change.Root.DescendantTokens())
        {
            if (change.Has(token) && IsFixedNumber(token))
            {
                yield return change.Ask("fixed value", LineOf(token.GetLocation()), token.Text);
            }

            // A query has many lines, and the player may have changed only one of them.
            var lines = IsText(token) ? token.Text.Split('\n') : [];
            for (var (index, line) = (0, LineOf(token.GetLocation())); index < lines.Length; index++, line++)
            {
                var value = names.FirstOrDefault(name => lines[index].Contains(name, StringComparison.OrdinalIgnoreCase)) ?? FixedValue().Match(lines[index]).Value;
                if (value.Length > 0 && change.Lines.Contains(line) && !before.Contains(value, StringComparison.OrdinalIgnoreCase))
                {
                    yield return change.Ask("fixed value", line, value);
                }
            }
        }

        static bool IsText(SyntaxToken token) => token.Kind() is SyntaxKind.StringLiteralToken or SyntaxKind.InterpolatedStringTextToken;
    }

    /// <summary><c>customer.Id == 7</c> and <c>new DateTime(2015, …)</c>. Other numbers, such as 100 for percent, are ordinary.</summary>
    private static bool IsFixedNumber(SyntaxToken token) =>
        token.IsKind(SyntaxKind.NumericLiteralToken) && token.Value is int number && token.Parent?.Parent switch
        {
            BinaryExpressionSyntax { RawKind: (int)SyntaxKind.EqualsExpression or (int)SyntaxKind.NotEqualsExpression } comparison =>
                number != 0 && (comparison.Left == token.Parent ? comparison.Right : comparison.Left).ToString().EndsWith("id", StringComparison.OrdinalIgnoreCase),
            ArgumentSyntax { Parent: ArgumentListSyntax { Parent: ObjectCreationExpressionSyntax { Type: var type } } arguments } argument =>
                number > 1990 && arguments.Arguments[0] == argument && type.ToString().EndsWith("DateTime", StringComparison.Ordinal),
            _ => false,
        };

    /// <summary>A new method that nobody calls, or only the tests.</summary>
    private static IEnumerable<Remark> Callers(Change change, MethodDeclarationSyntax method, IReadOnlyList<Project> projects)
    {
        var name = method.Identifier.ValueText;
        var own = projects.First(project => project.Files.Contains(change.File));
        if (own.Compilation.GetSemanticModel(method.SyntaxTree).GetDeclaredSymbol(method) is not { } symbol || symbol.IsOverride || name == "Main")
        {
            yield break;
        }

        var places = new HashSet<Location> { symbol.Locations[0] };
        foreach (var member in symbol.ContainingType.AllInterfaces.SelectMany(type => type.GetMembers(name)))
        {
            if (SymbolEqualityComparer.Default.Equals(symbol.ContainingType.FindImplementationForInterfaceMember(member), symbol))
            {
                if (!member.Locations[0].IsInSource)
                {
                    yield break; // The bank's framework calls it.
                }

                places.Add(member.Locations[0]);
            }
        }

        for (var type = symbol.ContainingType.BaseType; type is not null; type = type.BaseType)
        {
            if (type.Name == "Controller")
            {
                yield break; // An address in Startup.cs calls it.
            }
        }

        var (inTests, inCode) = (0, 0);
        foreach (var project in projects)
        {
            foreach (var file in project.Files)
            {
                foreach (var use in file.Tree.GetRoot().DescendantNodes().OfType<SimpleNameSyntax>()
                    .Where(use => use.Identifier.ValueText == name && (use.SyntaxTree != method.SyntaxTree || !method.Span.Contains(use.Span))))
                {
                    var info = project.Compilation.GetSemanticModel(file.Tree).GetSymbolInfo(use);
                    var used = info.Symbol ?? info.CandidateSymbols.FirstOrDefault();
                    used = ((used as IMethodSymbol)?.ReducedFrom ?? used)?.OriginalDefinition;
                    if (used is not null && used.Locations.Any(places.Contains))
                    {
                        _ = IsTest(project, file) ? inTests++ : inCode++;
                    }
                }
            }
        }

        if (inCode == 0)
        {
            yield return change.Ask(inTests > 0 ? "only tests" : "unused", method.Identifier.GetLocation(), name);
        }
    }

    /// <summary>A long new method that is another one with a few words changed.</summary>
    private static IEnumerable<Remark> Copies(Change change, MethodDeclarationSyntax method, IReadOnlyList<Project> projects)
    {
        var words = WordsOf(method);
        if (words.Count < LongEnoughToBeACopy)
        {
            yield break;
        }

        var original = projects.SelectMany(project => project.Files.Where(file => !IsTest(project, file)))
            .SelectMany(file => Methods(file.Tree.GetRoot()))
            .FirstOrDefault(other => other != method && WordsOf(other) is var others && others.Count == words.Count
                && words.Zip(others).All(pair => pair.First.IsKind(pair.Second.Kind()))
                && words.Zip(others).Count(pair => pair.First.Text == pair.Second.Text) >= words.Count * 0.75);
        if (original is not null)
        {
            yield return change.Ask("copied", method.Identifier.GetLocation(), method.Identifier.ValueText, original.Identifier.ValueText);
        }

        static List<SyntaxToken> WordsOf(MethodDeclarationSyntax method) => [.. ((SyntaxNode?)method.Body ?? method.ExpressionBody)?.DescendantTokens() ?? []];
    }

    private static IEnumerable<Remark> DebugOutput(Change change, IReadOnlyList<Project> projects)
    {
        var model = projects.First(project => project.Files.Contains(change.File)).Compilation.GetSemanticModel(change.File.Tree);
        return from call in change.Root.DescendantNodes().OfType<InvocationExpressionSyntax>()
               where change.Has(call.GetFirstToken())
               let type = model.GetSymbolInfo(call).Symbol?.ContainingType?.ToDisplayString()
               where type is "System.Console" or "System.Diagnostics.Debug" or "System.Diagnostics.Trace"
               select change.Ask("debug output", call.GetLocation(), call.Expression.ToString());
    }

    private static IEnumerable<Remark> CommentedOutCode(Change change) =>
        from comment in change.Root.DescendantTrivia()
        where comment.Kind() is SyntaxKind.SingleLineCommentTrivia or SyntaxKind.MultiLineCommentTrivia
        where change.Lines.Contains(LineOf(comment.GetLocation()))
        where comment.ToString().Split('\n').Any(line => CodeInAComment().IsMatch(line))
        select change.Ask("commented out", comment.GetLocation());

    private static int LineOf(Location place) => place.GetLineSpan().StartLinePosition.Line;

    private static IEnumerable<MethodDeclarationSyntax> Methods(SyntaxNode root) => root.DescendantNodes().OfType<MethodDeclarationSyntax>();

    private static IEnumerable<MethodDeclarationSyntax> Tests(SyntaxNode root) =>
        Methods(root).Where(method => method.AttributeLists.SelectMany(list => list.Attributes).Any(attribute => attribute.Name.ToString().Split('.')[^1] is "Test" or "TestAttribute"));

    public static bool IsTest(Project project, SourceFile file) => project.File.Name.EndsWith("Tests", StringComparison.Ordinal) || Tests(file.Tree.GetRoot()).Any();

    private static string KeyOf(MethodDeclarationSyntax method) =>
        $"{(method.Parent as BaseTypeDeclarationSyntax)?.Identifier.ValueText}.{method.Identifier.ValueText}({method.ParameterList.Parameters.Count})";

    /// <summary>A month such as 2015-10, or <c>customer_id = 7</c> in a query.</summary>
    [GeneratedRegex(@"\b(?:19|20)\d\d-\d\d(?:-\d\d)?\b|\b(?:\w+_)?id\s*=\s*\d+", RegexOptions.IgnoreCase)]
    private static partial Regex FixedValue();

    /// <summary>English sentences do not end like this.</summary>
    [GeneratedRegex(@"[\w)\]""'}]\s*;\s*(?:\*/\s*)?$|^\W*(?:if|for|foreach|while|using)\s*\(.*\)\s*\{?\s*$|\)\s*\{\s*$")]
    private static partial Regex CodeInAComment();
}
