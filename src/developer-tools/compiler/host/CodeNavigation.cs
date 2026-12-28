using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace WorksOnMyMachine.Compiler;

/// <summary>Finds out what a name means, and for "Go to definition" also where the bank's code writes that down.</summary>
internal static class CodeNavigation
{
    public static Location? DefinitionAt(SemanticModel model, int position)
    {
        return NameAt(model, position)?.Meaning is { } symbol and not INamespaceSymbol && Written(symbol) is { IsImplicitlyDeclared: false } written
            ? written.Locations.FirstOrDefault(location => location.IsInSource)
            : null;
    }

    /// <summary>The symbol as somebody wrote it down: "Where" of any list, and not the one of a list of accounts.</summary>
    public static ISymbol Written(ISymbol symbol) => (symbol is IMethodSymbol { ReducedFrom: { } extension } ? extension : symbol).OriginalDefinition;

    /// <summary>The name at a position or right before it, with what it stands for. Words such as "int" and "var" stand for a type.</summary>
    public static (SyntaxToken Name, ISymbol Meaning)? NameAt(SemanticModel model, int position)
    {
        var token = model.SyntaxTree.GetRoot().FindToken(position);
        if (position == token.SpanStart && !IsName(token))
        {
            token = token.GetPreviousToken(); // The cursor is right behind the name.
        }

        return IsName(token) && position >= token.SpanStart && position <= token.Span.End && MeaningOf(model, token) is { } symbol ? (token, symbol) : null;
    }

    /// <summary>What a name stands for. The "base" and "this" in front of a constructor's body stand for another constructor.</summary>
    public static ISymbol? MeaningOf(SemanticModel model, SyntaxToken token)
    {
        if (token.Parent is not { } node)
        {
            return null;
        }

        // "new AccountRow(…)" means the constructor, if somebody wrote one. Every class has one, even when nobody did.
        var symbol = node.Parent is ObjectCreationExpressionSyntax creation && creation.Type == node && model.GetSymbolInfo(creation).Symbol is { IsImplicitlyDeclared: false } constructor
            ? constructor
            : model.GetDeclaredSymbol(node) ?? model.GetSymbolInfo(node) switch
            {
                { Symbol: { } found } => found,
                { CandidateSymbols: [var candidate, ..] } => candidate,
                _ => null,
            };
        return symbol is IAliasSymbol alias ? alias.Target : symbol;
    }

    private static bool IsName(SyntaxToken token) => token.IsKind(SyntaxKind.IdentifierToken) || token.Parent is PredefinedTypeSyntax;
}
