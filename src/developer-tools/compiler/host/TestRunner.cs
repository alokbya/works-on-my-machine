using System.Reflection;
using ThirdPrairie.Testing;

namespace WorksOnMyMachine.Compiler;

internal sealed record TestResult(string Name, Exception? Failure, string Output);

internal static class TestRunner
{
    public static List<TestResult> RunAll(Assembly assembly)
    {
        var results = new List<TestResult>();
        foreach (var type in assembly.GetTypes())
        {
            foreach (var method in type.GetMethods())
            {
                if (method.IsDefined(typeof(TestAttribute), inherit: false))
                {
                    results.Add(Run(type, method));
                }
            }
        }

        return results;
    }

    /// <summary>Runs the bank's code. Returns what it threw, and what it printed.</summary>
    public static (Exception? Failure, string Output) Listen(Action code)
    {
        var realOutput = Console.Out;
        using var output = new StringWriter();
        Console.SetOut(output);
        Exception? failure = null;
        try
        {
            code();
        }
        catch (TargetInvocationException wrapper) when (wrapper.InnerException is not null)
        {
            failure = wrapper.InnerException;
        }
        catch (Exception exception)
        {
            failure = exception;
        }
        finally
        {
            Console.SetOut(realOutput);
        }

        return (failure, output.ToString());
    }

    private static TestResult Run(Type type, MethodInfo method)
    {
        var (failure, output) = Listen(() => method.Invoke(method.IsStatic ? null : Activator.CreateInstance(type), null));
        return new TestResult($"{type.Name}.{method.Name}", failure, output);
    }
}
