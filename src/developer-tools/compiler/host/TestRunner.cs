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

    private static TestResult Run(Type type, MethodInfo method)
    {
        var realOutput = Console.Out;
        using var output = new StringWriter();
        Console.SetOut(output);
        Exception? failure = null;
        try
        {
            method.Invoke(method.IsStatic ? null : Activator.CreateInstance(type), null);
        }
        catch (TargetInvocationException wrapper) when (wrapper.InnerException is not null)
        {
            failure = wrapper.InnerException;
        }
        finally
        {
            Console.SetOut(realOutput);
        }

        return new TestResult($"{type.Name}.{method.Name}", failure, output.ToString());
    }
}
