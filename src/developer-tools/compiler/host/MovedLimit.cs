using System.Globalization;
using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace WorksOnMyMachine.Compiler;

/// <summary>
/// Moves a limit in the bank's code a little, to find out whether a test notices. The compiler decides which numbers are the
/// limit, so "50000m", "50 * 1000" and a constant with a name all count.
/// </summary>
internal static class MovedLimit
{
    /// <summary>
    /// The files that change, with their new text: either the tests or everything else. A <paramref name="step"/> below zero
    /// moves the limit down.
    /// </summary>
    public static IEnumerable<(string File, string Text)> In(IReadOnlyList<Project> projects, bool tests, decimal limit, decimal step)
    {
        var smallest = Math.Abs(step);
        // The code can also name the last number before the limit, or count in the smallest unit, such as cents.
        (decimal Number, decimal Step)[] writtenAs =
            [(limit, step), (limit - smallest, step), (limit / smallest, Math.Sign(step)), ((limit / smallest) - 1, Math.Sign(step))];

        foreach (var project in projects)
        {
            foreach (var file in project.Files.Where(file => IsTest(file) == tests))
            {
                var model = project.Compilation.GetSemanticModel(file.Tree);
                var found = new Dictionary<SyntaxNode, string>();
                // From the outside to the inside, so "50 * 1000" is one number. The name of a constant is replaced too, and then
                // a test that uses the code's own constant moves without the code.
                foreach (var expression in file.Tree.GetRoot().DescendantNodes().OfType<ExpressionSyntax>())
                {
                    if (!expression.Ancestors().Any(found.ContainsKey)
                        && NumberIn(model.GetConstantValue(expression)) is { } number
                        && writtenAs.FirstOrDefault(way => way.Number == number) is { Step: not 0 } way)
                    {
                        found[expression] = Write(number, way.Step, model.GetTypeInfo(expression));
                    }
                }

                if (found.Count > 0)
                {
                    var text = new StringBuilder(file.Text);
                    foreach (var (expression, moved) in found.OrderByDescending(change => change.Key.SpanStart))
                    {
                        text.Remove(expression.SpanStart, expression.Span.Length).Insert(expression.SpanStart, moved);
                    }

                    yield return (file.Path, text.ToString());
                }
            }
        }
    }

    /// <summary>src/developer-tools/review.ts decides it in the same way.</summary>
    private static bool IsTest(SourceFile file) =>
        file.Path.Contains("tests/", StringComparison.OrdinalIgnoreCase) || file.Text.Contains("[Test]", StringComparison.Ordinal);

    private static decimal? NumberIn(Optional<object?> constant) => constant.Value switch
    {
        decimal number => number,
        int or uint or long or ulong or short or ushort => Convert.ToDecimal(constant.Value, CultureInfo.InvariantCulture),
        double or float when Math.Abs(Convert.ToDouble(constant.Value, CultureInfo.InvariantCulture)) < 1e15 => Convert.ToDecimal(constant.Value, CultureInfo.InvariantCulture),
        _ => null,
    };

    /// <summary>"50000" can become "50000.01m" only where a decimal fits, such as in a comparison with one.</summary>
    private static string Write(decimal number, decimal step, TypeInfo type)
    {
        var (smallest, ending) = (EndingFor(type.ConvertedType) ?? EndingFor(type.Type)) is { } found
            ? (step, found)
            : (Math.Sign(step), ""); // A whole number can only move by one.
        return (number + smallest).ToString(CultureInfo.InvariantCulture) + ending;
    }

    private static string? EndingFor(ITypeSymbol? type) => type switch
    {
        INamedTypeSymbol { OriginalDefinition.SpecialType: SpecialType.System_Nullable_T } nullable => EndingFor(nullable.TypeArguments[0]),
        { SpecialType: SpecialType.System_Decimal } => "m",
        { SpecialType: SpecialType.System_Double } => "d",
        { SpecialType: SpecialType.System_Single } => "f",
        _ => null,
    };
}
