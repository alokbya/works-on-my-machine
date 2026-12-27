using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace WorksOnMyMachine.Compiler;

/// <summary>Finds out what a name means, and for "Go to definition" also where the bank's code writes that down.</summary>
internal static class CodeNavigation
{
    public static Location? DefinitionAt(SemanticModel model, int position)
    {
        var symbol = NameAt(model, position)?.Meaning;
        symbol = symbol is IMethodSymbol { ReducedFrom: { } extension } ? extension : symbol;
        return symbol is INamespaceSymbol or null || symbol.OriginalDefinition is not { IsImplicitlyDeclared: false } written
            ? null
            : written.Locations.FirstOrDefault(location => location.IsInSource);
    }

    /// <summary>The name at a position or right before it, with what it stands for. Words such as "int" and "var" stand for a type.</summary>
    public static (SyntaxToken Name, ISymbol Meaning)? NameAt(SemanticModel model, int position)
    {
        var token = model.SyntaxTree.GetRoot().FindToken(position);
        if (position == token.SpanStart && !IsName(token))
        {
            token = token.GetPreviousToken(); // The cursor is right behind the name.
        }

        if (!IsName(token) || token.Parent is not { } node || position < token.SpanStart || position > token.Span.End)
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
        symbol = symbol is IAliasSymbol alias ? alias.Target : symbol;
        return symbol is null ? null : (token, symbol);
    }

    private static bool IsName(SyntaxToken token) => token.IsKind(SyntaxKind.IdentifierToken) || token.Parent is PredefinedTypeSyntax;
}
