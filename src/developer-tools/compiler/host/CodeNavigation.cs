using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace WorksOnMyMachine.Compiler;

/// <summary>"Go to definition": finds where the bank's code writes down what a name means.</summary>
internal static class CodeNavigation
{
    public static Location? DefinitionAt(SemanticModel model, int position)
    {
        var token = model.SyntaxTree.GetRoot().FindToken(position);
        if (position == token.SpanStart && !token.IsKind(SyntaxKind.IdentifierToken))
        {
            token = token.GetPreviousToken(); // The cursor is right behind the name.
        }

        if (!token.IsKind(SyntaxKind.IdentifierToken) || token.Parent is not { } node || position < token.SpanStart || position > token.Span.End)
        {
            return null;
        }

        // "new AccountRow(…)" means the constructor, if somebody wrote one.
        var symbol = node.Parent is ObjectCreationExpressionSyntax creation && creation.Type == node && Written(model.GetSymbolInfo(creation).Symbol) is { } constructor
            ? constructor
            : model.GetDeclaredSymbol(node) ?? model.GetSymbolInfo(node) switch
            {
                { Symbol: { } found } => found,
                { CandidateSymbols: [var candidate, ..] } => candidate,
                _ => null,
            };
        symbol = symbol is IMethodSymbol { ReducedFrom: { } extension } ? extension : symbol;
        return symbol is INamespaceSymbol ? null : Written(symbol?.OriginalDefinition)?.Locations.First(location => location.IsInSource);
    }

    /// <summary>The symbol, if it is in the bank's own code. Every class has a constructor, even when nobody wrote one.</summary>
    private static ISymbol? Written(ISymbol? symbol) =>
        symbol is { IsImplicitlyDeclared: false } && symbol.Locations.Any(location => location.IsInSource) ? symbol : null;
}
