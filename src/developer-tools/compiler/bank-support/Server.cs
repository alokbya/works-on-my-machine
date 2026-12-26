using System.Configuration;
using System.Globalization;
using System.Reflection;
using System.Runtime.ExceptionServices;

namespace ThirdPrairie.Web;

/// <summary>Sets up an application when its server starts.</summary>
public interface IStartup
{
    void Configuration(WebApplication app);
}

/// <summary>Makes the controller for a request, with everything that it needs.</summary>
public interface IControllerFactory
{
    Controller Create(string controllerName);
}

/// <summary>Hears about every request.</summary>
public interface IRequestLog
{
    void Finished(string path, int status);

    void Failed(string path, Exception exception);
}

/// <summary>Answers requests. Each public method that returns a <see cref="Page"/> is an action.</summary>
public abstract class Controller
{
    /// <summary>Draws a page from the pages folder, such as "CustomerList", with the model as its props.</summary>
    protected Page View(string page, object model) => Page.Show(page, model);

    protected Page NotFound() => Page.NotFound();
}

/// <summary>Which action answers which address. The first one that fits wins.</summary>
public sealed class RouteTable
{
    private readonly List<(string[] Url, string Controller, string Action)> _routes = [];

    /// <summary>Adds an address, such as "customers/{id}". Names in braces become the parameters of the action.</summary>
    public void Map(string url, string controller, string action) => _routes.Add((Address.Split(url), controller, action));

    internal (string Controller, string Action, Dictionary<string, string> Values)? Find(string path)
    {
        var parts = Address.Split(path);
        foreach (var (url, controller, action) in _routes)
        {
            if (Address.Match(url, parts) is { } values)
            {
                return (controller, action, values);
            }
        }

        return null;
    }
}

/// <summary>An application on a server: its addresses, its controllers and its pages.</summary>
public sealed class WebApplication
{
    private IControllerFactory? _controllers;
    private IRequestLog? _log;
    private string _pages = "";

    internal WebApplication()
    {
    }

    public RouteTable Routes { get; } = new();

    public void UseControllers(IControllerFactory factory) => _controllers = factory;

    /// <summary>The folder of the React pages, seen from the folder of the server's project.</summary>
    public void UsePages(string folder) => _pages = folder;

    public void UseRequestLog(IRequestLog log) => _log = log;

    /// <summary>Answers one request. An exception goes into the log and then to the caller, as a page with status 500.</summary>
    internal Page Answer(string path, string projectFolder)
    {
        try
        {
            var page = Run(path);
            var sent = page.View is null ? page : page.Send(Address.Combine(projectFolder, _pages, page.View + ".tsx"));
            _log?.Finished(path, page.View is null ? 404 : 200);
            return sent;
        }
        catch (Exception exception)
        {
            _log?.Failed(path, exception);
            throw;
        }
    }

    private Page Run(string path)
    {
        if (Routes.Find(path) is not var (controllerName, actionName, values))
        {
            return Page.NotFound();
        }

        var factory = _controllers ?? throw new InvalidOperationException("The application has no controllers. Call UseControllers in Startup.");
        var controller = factory.Create(controllerName) ?? throw new InvalidOperationException($"There is no controller for '{controllerName}'.");
        var action = controller.GetType().GetMethods(BindingFlags.Public | BindingFlags.Instance)
            .FirstOrDefault(method => method.ReturnType == typeof(Page) && method.Name.Equals(actionName, StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException($"{controller.GetType().Name} has no action '{actionName}' that returns a Page.");
        return Address.Bind(values, action.GetParameters()) is { } arguments ? Address.Call(action, controller, arguments) : Page.NotFound();
    }
}

/// <summary>A server that listens on one address until it is disposed.</summary>
public sealed class WebServer : IDisposable
{
    private readonly WebApplication _app;
    private bool _stopped;

    private WebServer(WebApplication app) => _app = app;

    /// <summary>
    /// The request that the game wants an answer to. There is no network in the browser, so the game runs the whole program
    /// for each request: Main starts the server, the server answers here, and Main ends.
    /// </summary>
    internal static Request? Waiting { get; set; }

    public static WebServer Start<TStartup>(string address) where TStartup : IStartup, new()
    {
        if (address is null || !address.StartsWith("http://", StringComparison.OrdinalIgnoreCase) || address.Length == "http://".Length)
        {
            throw new ArgumentException($"The server cannot listen on '{address}'. An address looks like http://localhost:5000/.", nameof(address));
        }

        var app = new WebApplication();
        new TStartup().Configuration(app);
        return new WebServer(app);
    }

    /// <summary>Answers requests until somebody stops the program.</summary>
    public void WaitForShutdown()
    {
        ObjectDisposedException.ThrowIf(_stopped, this);
        if (Waiting is not { Answer: null, Failure: null } request)
        {
            return;
        }

        try
        {
            request.Answer = _app.Answer(request.Path, request.ProjectFolder);
        }
        catch (Exception exception)
        {
            request.Failure = ExceptionDispatchInfo.Capture(exception); // One bad request does not stop a server.
        }
    }

    public void Dispose() => _stopped = true;

    internal sealed class Request(string path, string projectFolder)
    {
        public string Path { get; } = path;
        public string ProjectFolder { get; } = projectFolder;
        public Page? Answer { get; set; }
        public ExceptionDispatchInfo? Failure { get; set; }
    }
}

/// <summary>The bank's compiled program, with what its project says about it.</summary>
internal sealed record WebProgram(MethodInfo Main, string ProjectFolder, string? Config);

/// <summary>Opens a page as a browser would. For tests of whole pages.</summary>
public static class Site
{
    /// <summary>The program with the server. Set by the compiler host before it runs anything.</summary>
    internal static WebProgram? Program { get; set; }

    /// <summary>Code from before the bank had a Program.cs, which names its addresses with [Route].</summary>
    internal static Assembly? OldApp { get; set; }

    public static Page Open(string path)
    {
        if (Program is null)
        {
            return OldRoutes.Open(OldApp ?? throw new InvalidOperationException("The bank's app is not running."), path);
        }

        var (main, projectFolder, config) = Program;
        var request = new WebServer.Request(path, projectFolder);
        var before = WebServer.Waiting;
        WebServer.Waiting = request;
        var configBefore = ConfigurationManager.Read(config); // A test has the settings of its own project.
        try
        {
            main.Invoke(null, main.GetParameters().Length == 0 ? null : [Array.Empty<string>()]);
        }
        catch (TargetInvocationException wrapper) when (wrapper.InnerException is not null)
        {
            ExceptionDispatchInfo.Throw(wrapper.InnerException);
        }
        finally
        {
            WebServer.Waiting = before;
            ConfigurationManager.Read(configBefore);
        }

        request.Failure?.Throw();
        return request.Answer
            ?? throw new InvalidOperationException("The program ended before its server answered. Main has to call WaitForShutdown after it starts the server.");
    }
}

/// <summary>Addresses and their parts.</summary>
internal static class Address
{
    public static string[] Split(string path) => path.Split('/', StringSplitOptions.RemoveEmptyEntries);

    /// <summary>The folder of a file. Empty for a file that is in no folder.</summary>
    public static string FolderOf(string path) => path[..Math.Max(0, path.LastIndexOf('/'))];

    /// <summary>The text at each name in braces, or null if the address does not fit.</summary>
    public static Dictionary<string, string>? Match(string[] url, string[] path)
    {
        if (url.Length != path.Length)
        {
            return null;
        }

        var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < url.Length; i++)
        {
            if (url[i].StartsWith('{') && url[i].EndsWith('}'))
            {
                values[url[i][1..^1]] = path[i];
            }
            else if (!string.Equals(url[i], path[i], StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }
        }

        return values;
    }

    /// <summary>The arguments for a method, or null if a text in the address is not a number where one is needed.</summary>
    public static object[]? Bind(Dictionary<string, string> values, ParameterInfo[] parameters)
    {
        if (values.Keys.FirstOrDefault(name => !Array.Exists(parameters, parameter => name.Equals(parameter.Name, StringComparison.OrdinalIgnoreCase))) is { } unused)
        {
            throw new InvalidOperationException($"The route needs a parameter named '{unused}'.");
        }

        var arguments = new object[parameters.Length];
        foreach (var parameter in parameters)
        {
            if (!values.TryGetValue(parameter.Name!, out var text))
            {
                throw new InvalidOperationException($"The route has no value for the parameter '{parameter.Name}'.");
            }

            if (parameter.ParameterType != typeof(int))
            {
                arguments[parameter.Position] = text;
            }
            else if (int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out var number))
            {
                arguments[parameter.Position] = number;
            }
            else
            {
                return null;
            }
        }

        return arguments;
    }

    /// <summary>Calls the bank's code. Its exceptions come out as they are, with their own stack traces.</summary>
    public static Page Call(MethodInfo method, object? target, object[] arguments)
    {
        try
        {
            return method.Invoke(target, arguments) as Page ?? Page.NotFound();
        }
        catch (TargetInvocationException wrapper) when (wrapper.InnerException is not null)
        {
            ExceptionDispatchInfo.Throw(wrapper.InnerException);
            throw;
        }
    }

    /// <summary>Puts folders together, such as "src/Server" and "..\Pages". The result has forward slashes.</summary>
    public static string Combine(params string[] folders)
    {
        var parts = new List<string>();
        foreach (var part in folders.SelectMany(folder => folder.Split('/', '\\')).Where(part => part is not ("" or ".")))
        {
            if (part == ".." && parts.Count > 0)
            {
                parts.RemoveAt(parts.Count - 1);
            }
            else
            {
                parts.Add(part);
            }
        }

        return string.Join('/', parts);
    }
}
