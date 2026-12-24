using System.Diagnostics;
using System.Diagnostics.CodeAnalysis;
using System.Reflection;
using System.Reflection.Metadata;
using System.Reflection.Metadata.Ecma335;
using System.Text;

namespace WorksOnMyMachine.Compiler;

/// <summary>
/// Writes stack traces for the player's own code with file names and line numbers. The browser runtime leaves the
/// line numbers out, so this class looks them up in the debug symbols from the same build.
/// </summary>
internal static class PlayerStackTrace
{
    [UnconditionalSuppressMessage("Trimming", "IL2026", Justification = "Player code is compiled in the browser and never trimmed.")]
    public static string Describe(Exception exception, Assembly playerAssembly, MetadataReader symbols)
    {
        var text = new StringBuilder();
        foreach (var frame in new StackTrace(exception).GetFrames())
        {
            if (frame.GetMethod() is { } method && method.Module.Assembly == playerAssembly)
            {
                var parameters = string.Join(", ", method.GetParameters().Select(p => $"{p.ParameterType.Name} {p.Name}"));
                text.Append($"at {method.DeclaringType}.{method.Name}({parameters})");
                if (FindLine(symbols, method.MetadataToken, frame.GetILOffset()) is var (file, line))
                {
                    text.Append($" in {file}:line {line}");
                }

                text.Append('\n');
            }
        }

        return text.ToString().TrimEnd();
    }

    private static (string File, int Line)? FindLine(MetadataReader symbols, int methodToken, int offset)
    {
        var handle = ((MethodDefinitionHandle)MetadataTokens.Handle(methodToken)).ToDebugInformationHandle();
        SequencePoint? best = null;
        foreach (var point in symbols.GetMethodDebugInformation(handle).GetSequencePoints())
        {
            if (!point.IsHidden && (best is null || point.Offset <= offset))
            {
                best = point;
            }
        }

        return best is { } found
            ? (symbols.GetString(symbols.GetDocument(found.Document).Name), found.StartLine)
            : null;
    }
}
