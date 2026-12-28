using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace WorksOnMyMachine.Compiler;

/// <summary>
/// A name that the player could write. <c>Kind</c> is one of the kinds in src/shared/computer.ts. <c>Symbol</c> is null for a
/// keyword. A name is outdated when its library says so about every version of it.
/// </summary>
internal sealed record Suggestion(string Name, string Kind, string Signature, ISymbol? Symbol = null, bool IsOutdated = false);

/// <summary>The versions of the method that is being called, and the parameter that the player is writing.</summary>
internal sealed record CallHelp(IReadOnlyList<IMethodSymbol> Methods, int Active, int Parameter);

/// <summary>
/// Ordinary code completion: asks the compiler which names exist at the cursor. The code is usually broken there, because
/// the player is in the middle of a word, and Roslyn still understands the rest.
/// </summary>
internal static class CodeCompletion
{
    /// <summary>How a declaration looks in the list: short names, and no "string?", which C# 6 does not have.</summary>
    internal static readonly SymbolDisplayFormat Format = new(
        typeQualificationStyle: SymbolDisplayTypeQualificationStyle.NameOnly,
        genericsOptions: SymbolDisplayGenericsOptions.IncludeTypeParameters,
        memberOptions: SymbolDisplayMemberOptions.IncludeType | SymbolDisplayMemberOptions.IncludeParameters | SymbolDisplayMemberOptions.IncludeContainingType,
        parameterOptions: SymbolDisplayParameterOptions.IncludeType | SymbolDisplayParameterOptions.IncludeName
            | SymbolDisplayParameterOptions.IncludeParamsRefOut | SymbolDisplayParameterOptions.IncludeDefaultValue,
        localOptions: SymbolDisplayLocalOptions.IncludeType,
        kindOptions: SymbolDisplayKindOptions.IncludeTypeKeyword | SymbolDisplayKindOptions.IncludeNamespaceKeyword,
        miscellaneousOptions: SymbolDisplayMiscellaneousOptions.UseSpecialTypes);

    private static readonly SymbolDisplayFormat TypeFormat = Format.WithKindOptions(SymbolDisplayKindOptions.None);

    private static readonly string[] TypeKeywords =
        ["bool", "char", "decimal", "double", "int", "long", "object", "string"];

    private static readonly string[] ExpressionKeywords =
        ["as", "base", "default", "false", "in", "is", "nameof", "new", "null", "out", "ref", "this", "true", "typeof", "var"];

    private static readonly string[] StatementKeywords =
        ["break", "case", "catch", "const", "continue", "do", "else", "finally", "for", "foreach", "if", "return", "switch", "throw", "try", "using", "while"];

    private static readonly string[] MemberKeywords =
        ["abstract", "class", "const", "enum", "interface", "internal", "namespace", "override", "private", "protected", "public", "readonly", "sealed", "static", "struct", "using", "virtual", "void"];

    private static readonly string[] AccessorKeywords = ["get", "private", "set"];

    /// <summary>The names that fit at a position. Variables come first, then members, then the bank's own types, then the rest.</summary>
    public static IReadOnlyList<Suggestion> At(SemanticModel model, int position)
    {
        var root = model.SyntaxTree.GetRoot();
        if (IsText(root, position))
        {
            return [];
        }

        var word = TokenBefore(root, position);
        var isWord = word.Span.End >= position && (word.IsKind(SyntaxKind.IdentifierToken) || SyntaxFacts.IsKeywordKind(word.Kind()) || SyntaxFacts.IsContextualKeyword(word.Kind()));
        if (isWord && IsNewName(word))
        {
            return [];
        }

        var before = isWord ? word.GetPreviousToken() : word;
        var start = isWord ? word.SpanStart : position;
        if (before.IsKind(SyntaxKind.DotToken))
        {
            return Describe(MembersAfter(model, before, start));
        }

        if (before.Parent is UsingDirectiveSyntax)
        {
            return Describe(model.Compilation.GlobalNamespace.GetNamespaceMembers());
        }

        if (before.Parent is AttributeListSyntax)
        {
            return Describe(model.LookupNamespacesAndTypes(start).Where(symbol => symbol is INamedTypeSymbol type && IsAttribute(type)));
        }

        if (before.Parent is AccessorListSyntax or AccessorDeclarationSyntax { Body: null })
        {
            return [.. AccessorKeywords.Select(Keyword)];
        }

        if (before.Parent is InitializerExpressionSyntax { Parent: ObjectCreationExpressionSyntax creation } initializer
            && (before.IsKind(SyntaxKind.OpenBraceToken) || before.IsKind(SyntaxKind.CommaToken))
            && model.GetTypeInfo(creation).Type is { } created && !created.AllInterfaces.Any(i => i.SpecialType == SpecialType.System_Collections_IEnumerable))
        {
            var written = initializer.Expressions.OfType<AssignmentExpressionSyntax>().Select(assignment => assignment.Left.ToString()).ToHashSet();
            return Describe(model.LookupSymbols(start, created).Where(symbol => CanBeSet(symbol) && !written.Contains(symbol.Name)));
        }

        var inCode = before.Parent?.AncestorsAndSelf().Any(node => node is BlockSyntax or ArrowExpressionClauseSyntax or EqualsValueClauseSyntax) == true
            && !(before.IsKind(SyntaxKind.CloseBraceToken) && before.Parent is BlockSyntax { Parent: MemberDeclarationSyntax });
        return inCode
            ? [.. Describe(NamesInScope(model, start)), .. ExpressionKeywords.Select(Keyword), .. TypeKeywords.Select(Keyword), .. StartsStatement(before) ? StatementKeywords.Select(Keyword) : []]
            : [.. MemberKeywords.Select(Keyword), .. TypeKeywords.Select(Keyword), .. Describe(model.LookupNamespacesAndTypes(start))];
    }

    /// <summary>What the player can pass to the call around a position, or null.</summary>
    public static CallHelp? CallAt(SemanticModel model, int position)
    {
        var root = model.SyntaxTree.GetRoot();
        var list = TokenBefore(root, position).Parent?.AncestorsAndSelf().OfType<ArgumentListSyntax>()
            .FirstOrDefault(arguments => arguments.OpenParenToken.Span.End <= position
                && (arguments.CloseParenToken.IsMissing || position <= arguments.CloseParenToken.SpanStart));
        var methods = list?.Parent switch
        {
            InvocationExpressionSyntax call => model.GetMemberGroup(call.Expression).OfType<IMethodSymbol>().Where(ExistedIn2015),
            ObjectCreationExpressionSyntax creation when model.GetTypeInfo(creation).Type is INamedTypeSymbol type =>
                type.InstanceConstructors.Where(constructor => model.IsAccessible(position, constructor)),
            _ => [],
        };
        // The simplest first: few parameters, and texts and numbers before an IFormatProvider.
        var all = methods.OrderBy(method => method.Parameters.Length)
            .ThenBy(method => method.Parameters.Count(parameter => parameter.Type.SpecialType == SpecialType.None)).ToList();
        if (all.Count == 0)
        {
            return null;
        }

        var next = list!.Arguments.GetSeparators().Count(comma => comma.Span.End <= position);
        var chosen = all.IndexOf((model.GetSymbolInfo(list.Parent!).Symbol as IMethodSymbol)!);
        // Empty brackets already fit "ToString()". Whoever just typed "(" wants to know what can go in.
        var fits = chosen >= 0 && all[chosen].Parameters.Length > 0;
        return new CallHelp(all, fits ? chosen : Math.Max(0, all.FindIndex(method => method.Parameters.Length > next)), next);
    }

    /// <summary>The declaration, such as "DateTime DateTime.AddDays(double value)".</summary>
    public static string Describe(ISymbol symbol) => symbol is IMethodSymbol { MethodKind: MethodKind.ReducedExtension } method
        // Otherwise Where would be "IEnumerable&lt;Transaction&gt; IEnumerable&lt;Transaction&gt;.Where&lt;Transaction&gt;(…)".
        ? $"{method.ReturnType.ToDisplayString(TypeFormat)} {method.Name}({string.Join(", ", method.Parameters.Select(Describe))})"
        : symbol.ToDisplayString(Format);

    /// <summary>The last token that starts before a position.</summary>
    private static SyntaxToken TokenBefore(SyntaxNode root, int position)
    {
        var token = root.FindToken(Math.Max(0, position - 1));
        return token.SpanStart >= position ? token.GetPreviousToken() : token;
    }

    /// <summary>In a comment, a text or a number there is nothing to suggest.</summary>
    private static bool IsText(SyntaxNode root, int position)
    {
        if (position == 0)
        {
            return false;
        }

        var trivia = root.FindTrivia(position - 1);
        if (trivia.IsKind(SyntaxKind.SingleLineCommentTrivia) || trivia.IsKind(SyntaxKind.SingleLineDocumentationCommentTrivia)
            || trivia.IsKind(SyntaxKind.MultiLineCommentTrivia) && position < trivia.Span.End)
        {
            return true;
        }

        var token = root.FindToken(position - 1);
        return token.Span.Contains(position - 1) && token.Kind() switch
        {
            SyntaxKind.StringLiteralToken or SyntaxKind.CharacterLiteralToken => position < token.Span.End || token.ContainsDiagnostics,
            SyntaxKind.InterpolatedStringTextToken or SyntaxKind.NumericLiteralToken => true,
            SyntaxKind.DotToken => token.GetPreviousToken().IsKind(SyntaxKind.NumericLiteralToken),
            _ => false,
        };
    }

    /// <summary>Whether the player is making up a name, such as a new variable. The compiler cannot know that one.</summary>
    private static bool IsNewName(SyntaxToken word) => word.Parent switch
    {
        VariableDeclaratorSyntax or ParameterSyntax or MethodDeclarationSyntax or PropertyDeclarationSyntax or BaseTypeDeclarationSyntax
            or EnumMemberDeclarationSyntax or ConstructorDeclarationSyntax or CatchDeclarationSyntax or TypeParameterSyntax => word.IsKind(SyntaxKind.IdentifierToken),
        ForEachStatementSyntax loop => word == loop.Identifier,
        IdentifierNameSyntax { Parent: NameEqualsSyntax or BaseNamespaceDeclarationSyntax } => true,
        _ => false,
    };

    private static IEnumerable<ISymbol> MembersAfter(SemanticModel model, SyntaxToken dot, int position)
    {
        switch (dot.Parent)
        {
            case MemberAccessExpressionSyntax access:
                return MembersOf(model, position, model.GetSymbolInfo(access.Expression).Symbol, model.GetTypeInfo(access.Expression).Type);
            case MemberBindingExpressionSyntax binding:
                // After "?.", the value is there. So "closedOn?." offers what a DateTime has, not what a DateTime? has.
                var value = binding.Ancestors().OfType<ConditionalAccessExpressionSyntax>().First(access => access.WhenNotNull.Span.Contains(binding.Span)).Expression;
                var type = model.GetTypeInfo(value).Type;
                return MembersOf(model, position, null, type is INamedTypeSymbol { OriginalDefinition.SpecialType: SpecialType.System_Nullable_T } nullable ? nullable.TypeArguments[0] : type);
            case QualifiedNameSyntax { Left: var left } name:
                if (model.GetSymbolInfo(left).Symbol is INamespaceOrTypeSymbol container)
                {
                    var members = MembersOf(model, position, container, null);
                    return name.Ancestors().OfType<UsingDirectiveSyntax>().Any() ? members.OfType<INamespaceSymbol>() : members;
                }

                // Before a line that starts with a name, "row." looks like the start of a type. It can still be a variable.
                var expression = SyntaxFactory.ParseExpression(left.ToString());
                return MembersOf(
                    model,
                    position,
                    model.GetSpeculativeSymbolInfo(left.SpanStart, expression, SpeculativeBindingOption.BindAsExpression).Symbol,
                    model.GetSpeculativeTypeInfo(left.SpanStart, expression, SpeculativeBindingOption.BindAsExpression).Type);
            default:
                return [];
        }
    }

    private static IEnumerable<ISymbol> MembersOf(SemanticModel model, int position, ISymbol? symbol, ITypeSymbol? type)
    {
        if ((symbol is IAliasSymbol alias ? alias.Target : symbol) is INamespaceOrTypeSymbol container)
        {
            return model.LookupSymbols(position, container).Where(member => member.IsStatic || member is INamespaceOrTypeSymbol);
        }

        return type is null or IErrorTypeSymbol || type.SpecialType == SpecialType.System_Void
            ? []
            : model.LookupSymbols(position, type, includeReducedExtensionMethods: true)
                .Where(member => !member.IsStatic && member is not INamespaceOrTypeSymbol);
    }

    private static IEnumerable<ISymbol> NamesInScope(SemanticModel model, int position)
    {
        var inStatic = model.GetEnclosingSymbol(position) is { IsStatic: true, Kind: not SymbolKind.NamedType };
        return model.LookupSymbols(position).Where(symbol => symbol switch
        {
            ILocalSymbol local => local.DeclaringSyntaxReferences.All(declaration => declaration.Span.End < position),
            IMethodSymbol or IPropertySymbol or IFieldSymbol or IEventSymbol => symbol.IsStatic || !inStatic,
            _ => true,
        });
    }

    private static bool StartsStatement(SyntaxToken before) => before.Kind() is SyntaxKind.OpenBraceToken or SyntaxKind.CloseBraceToken
        or SyntaxKind.SemicolonToken or SyntaxKind.CloseParenToken or SyntaxKind.ColonToken or SyntaxKind.ElseKeyword or SyntaxKind.DoKeyword;

    private static bool CanBeSet(ISymbol symbol) => !symbol.IsStatic && symbol is IPropertySymbol { SetMethod: not null, IsIndexer: false } or IFieldSymbol { IsReadOnly: false, IsConst: false };

    private static bool IsAttribute(INamedTypeSymbol type) => type.BaseType is { } parent && (parent.ToDisplayString() == "System.Attribute" || IsAttribute(parent));

    /// <summary>Leaves out spans. C# 6 can hardly use them, and they would fill the list of every text and array.</summary>
    internal static bool ExistedIn2015(ISymbol symbol) => symbol switch
    {
        INamespaceSymbol { Name: "Microsoft" } => false, // Nothing in it is of use here, and the game names no company.
        INamedTypeSymbol type => !type.IsRefLikeType,
        IMethodSymbol method => method.ContainingType?.Name != "MemoryExtensions" && !method.ReturnType.IsRefLikeType
            && !method.Parameters.Any(parameter => parameter.Type.IsRefLikeType),
        _ => true,
    };

    private static Suggestion Keyword(string word) => new(word, "keyword", "keyword");

    /// <summary>One suggestion for each name. A method with several versions is there once.</summary>
    private static List<Suggestion> Describe(IEnumerable<ISymbol> symbols) =>
    [
        .. symbols
            .Where(symbol => symbol.CanBeReferencedByName && ExistedIn2015(symbol) && symbol is not IMethodSymbol { MethodKind: not (MethodKind.Ordinary or MethodKind.ReducedExtension) })
            .GroupBy(symbol => symbol.Name)
            .OrderBy(group => Distance(group.First())).ThenBy(group => group.Key, StringComparer.OrdinalIgnoreCase)
            // A type's own ToString also comes with the one that it replaces.
            .Select(group => Describe(group.Key, [.. group.DistinctBy(symbol => symbol is IMethodSymbol method ? string.Join(",", method.Parameters.Select(Describe)) : "")])),
    ];

    private static Suggestion Describe(string name, IReadOnlyList<ISymbol> versions)
    {
        var symbol = versions[0];
        if (symbol is INamedTypeSymbol type && IsAttribute(type) && name.EndsWith("Attribute", StringComparison.Ordinal))
        {
            name = name[..^"Attribute".Length]; // [Test], not [TestAttribute].
        }

        var more = symbol is IMethodSymbol && versions.Count > 1 ? $" (+ {versions.Count - 1} more)" : "";
        var isOutdated = versions.All(version => CodeDescription.OutdatedBecause(version) is not null);
        return new Suggestion(name, KindOf(symbol), Describe(symbol) + more, symbol, isOutdated);
    }

    private static int Distance(ISymbol symbol) => symbol switch
    {
        ILocalSymbol or IParameterSymbol or IRangeVariableSymbol => 0,
        { ContainingType.SpecialType: SpecialType.System_Object } => 5, // Every value has these, so they are rarely the answer.
        IPropertySymbol or IFieldSymbol or IMethodSymbol or IEventSymbol => 1,
        INamedTypeSymbol type => type.Locations.Any(location => location.IsInSource) ? 2 : 3,
        _ => 4,
    };

    private static string KindOf(ISymbol symbol) => symbol switch
    {
        IMethodSymbol => "method",
        IPropertySymbol or IEventSymbol => "property",
        INamespaceOrTypeSymbol => "type",
        _ => "variable",
    };
}
