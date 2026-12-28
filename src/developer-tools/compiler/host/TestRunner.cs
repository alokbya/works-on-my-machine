using System.Reflection;
using ThirdPrairie.Testing;

namespace WorksOnMyMachine.Compiler;

internal sealed record TestResult(string Name, Exception? Failure, string Output);

internal static class TestRunner
{
    /// <summary>
    /// Runs the tests of one project. `only` picks some of them: one as "DayTests.Adds", or a whole class as "DayTests".
    /// Without a name in it, every test runs. The second value counts those that did not run.
    /// </summary>
    public static (List<TestResult> Results, int Skipped) Run(Assembly assembly, IReadOnlyCollection<string> only)
    {
        var results = new List<TestResult>();
        var skipped = 0;
        foreach (var type in assembly.GetTypes())
        {
            foreach (var method in type.GetMethods())
            {
                if (!method.IsDefined(typeof(TestAttribute), inherit: false))
                {
                    continue;
                }

                if (only.Count == 0 || only.Contains(type.Name) || only.Contains(NameOf(type, method)))
                {
                    results.Add(Run(type, method));
                }
                else
                {
                    skipped++;
                }
            }
        }

        return (results, skipped);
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

    private static string NameOf(Type type, MethodInfo method) => $"{type.Name}.{method.Name}";

    private static TestResult Run(Type type, MethodInfo method)
    {
        var (failure, output) = Listen(() => method.Invoke(method.IsStatic ? null : Activator.CreateInstance(type), null));
        return new TestResult(NameOf(type, method), failure, output);
    }
}
