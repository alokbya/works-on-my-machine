using System.Text.RegularExpressions;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace WorksOnMyMachine.Compiler;

/// <summary>What Studio shows about the name under the mouse. <c>Documentation</c> is empty if nobody wrote any.</summary>
internal sealed record Description(string Signature, string Documentation, Location Name);

/// <summary>Says what a name in the code is and which type it has, such as "(local variable) DateTime? closedOn".</summary>
/// <param name="frameworkComments">What the bank's framework says about its own names, by documentation ID.</param>
internal sealed partial class CodeDescription(IReadOnlyDictionary<string, string> frameworkComments)
{
    /// <summary>Like the list of suggestions, and also what a constant holds and whether a property can be set.</summary>
    private static readonly SymbolDisplayFormat Format = new(
        typeQualificationStyle: CodeCompletion.Format.TypeQualificationStyle,
        genericsOptions: CodeCompletion.Format.GenericsOptions,
        memberOptions: CodeCompletion.Format.MemberOptions | SymbolDisplayMemberOptions.IncludeConstantValue,
        parameterOptions: CodeCompletion.Format.ParameterOptions,
        propertyStyle: SymbolDisplayPropertyStyle.ShowReadWriteDescriptor,
        localOptions: CodeCompletion.Format.LocalOptions | SymbolDisplayLocalOptions.IncludeConstantValue,
        miscellaneousOptions: CodeCompletion.Format.MiscellaneousOptions);

    /// <summary>Reads the file that the C# compiler writes about a library.</summary>
    public static CodeDescription WithComments(string libraryXml) =>
        new(Member().Matches(libraryXml).ToDictionary(member => member.Groups["id"].Value, member => SummaryIn(member.Groups["text"].Value)));

    public Description? At(SemanticModel model, int position)
    {
        if (CodeNavigation.NameAt(model, position) is not var (name, symbol) || symbol is IErrorTypeSymbol or ITypeSymbol { SpecialType: SpecialType.System_Void })
        {
            return null;
        }

        return new Description(Sign(model, name, symbol), DocumentationOf(symbol), name.GetLocation());
    }

    private static string Sign(SemanticModel model, SyntaxToken name, ISymbol symbol) => symbol switch
    {
        INamespaceSymbol => $"namespace {symbol.ToDisplayString()}",
        ITypeParameterSymbol => $"(type parameter) {symbol.Name}",
        ITypeSymbol type => Sign(type),
        ILocalSymbol { IsConst: true } => $"(local constant) {symbol.ToDisplayString(Format)}",
        ILocalSymbol => $"(local variable) {symbol.ToDisplayString(Format)}",
        IParameterSymbol => $"(parameter) {symbol.ToDisplayString(Format)}",
        // Only the place in the code decides about the type of this one.
        IRangeVariableSymbol => $"(range variable) {symbol.ToMinimalDisplayString(model, name.SpanStart, Format)}",
        IFieldSymbol { ContainingType.TypeKind: TypeKind.Enum } => $"(enum member) {symbol.ToDisplayString(Format)}",
        IFieldSymbol { IsConst: true } => $"(constant) {symbol.ToDisplayString(Format)}",
        IFieldSymbol => $"(field) {symbol.ToDisplayString(Format)}",
        IMethodSymbol { MethodKind: MethodKind.ReducedExtension } => $"(extension) {CodeCompletion.Describe(symbol)}{MoreVersions(model, name, symbol)}",
        IMethodSymbol => CodeCompletion.Describe(symbol) + MoreVersions(model, name, symbol),
        _ => symbol.ToDisplayString(Format),
    };

    /// <summary>A type with its namespace, such as "struct System.DateTime". Types inside of it stay short.</summary>
    private static string Sign(ITypeSymbol type)
    {
        if (type is INamedTypeSymbol { OriginalDefinition.SpecialType: SpecialType.System_Nullable_T, TypeArguments: [var value] })
        {
            return $"{Sign(value)}?";
        }

        var kind = type.TypeKind switch
        {
            TypeKind.Class => "class",
            TypeKind.Struct => "struct",
            TypeKind.Interface => "interface",
            TypeKind.Enum => "enum",
            TypeKind.Delegate => "delegate",
            _ => null,
        };
        if (kind is null || type.IsAnonymousType)
        {
            return type.ToDisplayString(Format);
        }

        var name = type is INamedTypeSymbol { Arity: > 0 } ? type.ToDisplayString(Format) : type.Name; // "Int32", which the format calls "int".
        for (var outer = type.ContainingType; outer is not null; outer = outer.ContainingType)
        {
            name = $"{outer.ToDisplayString(Format)}.{name}";
        }

        return type.ContainingNamespace is { IsGlobalNamespace: false } space ? $"{kind} {space.ToDisplayString()}.{name}" : $"{kind} {name}";
    }

    /// <summary>" (+ 2 more)" for a method that exists with other parameters too.</summary>
    private static string MoreVersions(SemanticModel model, SyntaxToken name, ISymbol symbol)
    {
        IEnumerable<ISymbol> versions = (symbol, name.Parent) switch
        {
            (IMethodSymbol { MethodKind: MethodKind.Constructor }, _) =>
                symbol.ContainingType.InstanceConstructors.Where(constructor => model.IsAccessible(name.SpanStart, constructor)),
            (_, SimpleNameSyntax { Parent: MemberAccessExpressionSyntax access } used) when access.Name == used => model.GetMemberGroup(access),
            (_, ExpressionSyntax used) => model.GetMemberGroup(used),
            _ => symbol.ContainingType.GetMembers(symbol.Name),
        };
        var more = versions.OfType<IMethodSymbol>().Where(CodeCompletion.ExistedIn2015)
            .DistinctBy(method => string.Join(",", method.Parameters.Select(CodeCompletion.Describe))).Count() - 1;
        return more > 0 ? $" (+ {more} more)" : "";
    }

    private string DocumentationOf(ISymbol symbol)
    {
        var written = (symbol is IMethodSymbol { ReducedFrom: { } extension } ? extension : symbol).OriginalDefinition;
        if (written is not (INamedTypeSymbol or IMethodSymbol or IPropertySymbol or IFieldSymbol or IEventSymbol))
        {
            return "";
        }

        var text = written.DeclaringSyntaxReferences.Select(reference => CommentAbove(reference.GetSyntax())).FirstOrDefault(comment => comment != "")
            ?? frameworkComments.GetValueOrDefault(written.GetDocumentationCommentId() ?? "", "");
        // "[Test]" and "new Database(…)" mean a constructor. Most people only describe the type.
        return text == "" && written is IMethodSymbol { MethodKind: MethodKind.Constructor } ? DocumentationOf(written.ContainingType) : text;
    }

    /// <summary>The compiler skips these comments, because a build does not need them. So they are ordinary comments here.</summary>
    private static string CommentAbove(SyntaxNode declaration) =>
        SummaryIn(string.Join('\n', (declaration.FirstAncestorOrSelf<MemberDeclarationSyntax>()?.GetLeadingTrivia() ?? default)
            .Where(trivia => trivia.IsKind(SyntaxKind.SingleLineCommentTrivia))
            .Select(trivia => trivia.ToString())
            .Where(comment => comment.StartsWith("///", StringComparison.Ordinal))
            .Select(comment => comment[3..])));

    /// <summary>The text of a summary without its tags. A reference such as <c>cref="T:System.DateTime"</c> becomes "DateTime".</summary>
    private static string SummaryIn(string comment)
    {
        var text = Reference().Replace(Summary().Match(comment).Groups[1].Value, reference => reference.Groups["name"].Value);
        return Spaces().Replace(Tag().Replace(text, ""), " ").Trim().Replace("&lt;", "<").Replace("&gt;", ">").Replace("&quot;", "\"").Replace("&amp;", "&");
    }

    [GeneratedRegex("""<member name="(?<id>[^"]+)">(?<text>.*?)</member>""", RegexOptions.Singleline)]
    private static partial Regex Member();

    [GeneratedRegex("<summary>(.*?)</summary>", RegexOptions.Singleline)]
    private static partial Regex Summary();

    [GeneratedRegex("""<(see|seealso|paramref|typeparamref)\s+\w+="([^"(]*[.:])?(?<name>[^"(.:`{]*)[^"]*"\s*/>""")]
    private static partial Regex Reference();

    [GeneratedRegex("<[^>]*>")]
    private static partial Regex Tag();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
