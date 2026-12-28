// Runs the C# compiler, the player's code and a copy of the database, away from the page.
// The page stops this whole worker when the player's code runs for too long.

import type { Json, SqlValue } from "../../shared/computer.ts";
import { type Database, loadSqlite, type Sqlite } from "../database/sqlite.ts";

export type CSharpRequest =
  /** The first message. .NET's own files are in public/, so only the page knows their address. */
  | { readonly type: "start"; readonly runtime: string }
  /** "check" only looks for mistakes. "compile" does what a build does, and then runs nothing. */
  | { readonly type: "check"; readonly names: string[]; readonly texts: string[] }
  | { readonly type: "compile"; readonly names: string[]; readonly texts: string[] }
  /**
   * Names at the cursor, the parameters of the call around it, or something about the name at the cursor: where it comes
   * from, what it is, who uses it, what does its work, and what it is based on.
   */
  | {
    readonly type: "complete" | "describe call" | "find definition" | "describe name" | "find references" | "find implementations" | "find bases";
    readonly names: string[]; readonly texts: string[]; readonly file: string; readonly line: number; readonly column: number;
  }
  /** What a colleague would ask about the change from an older version, for Marcus. `lines` has the new lines of each changed file, as "0,4,5". */
  | {
    readonly type: "review"; readonly names: string[]; readonly texts: string[]; readonly oldNames: string[]; readonly oldTexts: string[];
    readonly changed: string[]; readonly lines: string[]; readonly customers: string[]; readonly failingTests: string;
  }
  /** Another version of the code, in which a limit is a step too high or too low. */
  | { readonly type: "move limit"; readonly names: string[]; readonly texts: string[]; readonly inTests: boolean; readonly limit: string; readonly step: string }
  /** `only` picks tests: one as "DayTests.Adds", or a whole class as "DayTests". An empty list runs all of them. */
  | { readonly type: "build"; readonly names: string[]; readonly texts: string[]; readonly database: Uint8Array; readonly only: string[] }
  /** A build that also says which of the player's lines its tests reach. `changed` and `lines` are the same as for a review. */
  | {
    readonly type: "test change"; readonly names: string[]; readonly texts: string[]; readonly database: Uint8Array;
    readonly changed: string[]; readonly lines: string[];
  }
  | { readonly type: "open page"; readonly names: string[]; readonly texts: string[]; readonly database: Uint8Array; readonly path: string };

export type CSharpAnswer =
  /** The player's code starts now. From here on, the page counts the seconds. */
  | { readonly type: "running" }
  /** `compiled` holds the compiler's messages, and `ran` what the code did, if it compiled. */
  | { readonly type: "done"; readonly compiled: Json; readonly ran: Json }
  /** The .NET runtime itself broke. This worker is of no use anymore. */
  | { readonly type: "broken"; readonly message: string };

/** The methods with [JSExport] in compiler/host/CompilerHost.cs. */
interface Host {
  Start(): Promise<void>;
  Check(names: string[], texts: string[]): string;
  Complete(names: string[], texts: string[], file: string, line: number, column: number): string;
  DescribeCall(names: string[], texts: string[], file: string, line: number, column: number): string;
  FindDefinition(names: string[], texts: string[], file: string, line: number, column: number): string;
  DescribeName(names: string[], texts: string[], file: string, line: number, column: number): string;
  FindReferences(names: string[], texts: string[], file: string, line: number, column: number): string;
  FindImplementations(names: string[], texts: string[], file: string, line: number, column: number): string;
  FindBases(names: string[], texts: string[], file: string, line: number, column: number): string;
  Review(
    oldNames: string[], oldTexts: string[], names: string[], texts: string[], changed: string[], lines: string[], customers: string[], failingTests: string,
  ): string;
  MoveLimit(names: string[], texts: string[], inTests: boolean, limit: string, step: string): string;
  Compile(names: string[], texts: string[]): string;
  RememberLines(changed: string[]): void;
  RunTests(only: string[]): string;
  DescribeTests(changed: string[], lines: string[]): string;
  OpenPage(path: string): string;
}

/** Two small projects that do a little of everything that the bank's code does. */
const warmUp = {
  "Pages/Pages.csproj": "<Project />",
  "Pages/HomeController.cs": `using System;
using System.Linq;
using ThirdPrairie.Data;
using ThirdPrairie.Web;

public class HomeController : Controller
{
    public Page Index(string id)
    {
        var day = new Database("bank").Query("SELECT '2015-11-17' AS day").Select(row => row.GetNullableDateTime("day")).Single();
        return View("Home", new { Id = id, Day = day?.ToString("MMM d, yyyy") ?? "none" });
    }
}
`,
  "Server/Server.csproj": `<Project><OutputType>Exe</OutputType><ProjectReference Include="..\\Pages\\Pages.csproj" /></Project>`,
  "Server/Program.cs": `using System;
using ThirdPrairie.Testing;
using ThirdPrairie.Web;

public class Program : IStartup, IControllerFactory
{
    public static void Main()
    {
        using (var server = WebServer.Start<Program>("http://localhost:5000/"))
        {
            Console.WriteLine("Listening");
            server.WaitForShutdown();
        }
    }

    public void Configuration(WebApplication app)
    {
        app.Routes.Map("home/{id}", "Home", "Index");
        app.UseControllers(this);
    }

    public Controller Create(string controllerName)
    {
        return new HomeController();
    }

    [Test]
    public void Runs()
    {
        Assert.AreEqual(@"{""id"":""a"",""day"":""Nov 17, 2015""}", Site.Open("/home/a").ToJson());
    }
}
`,
};

let sqlite: Sqlite;
let database: Database | undefined;
let host: Host;

const say = (answer: CSharpAnswer) => self.postMessage(answer);

async function start(runtimeAddress: string): Promise<void> {
  // Tells .NET that this worker runs it. Without this, .NET takes a worker that already listens for messages for one of
  // its own helper threads, and waits forever.
  Object.assign(globalThis, { dotnetSidecar: true });
  const { dotnet } = await import(/* @vite-ignore */ runtimeAddress) as {
    dotnet: { withConfig(config: { disableNoCacheFetch: boolean }): { withApplicationCulture(culture: string): { create(): Promise<{
      setModuleImports(name: string, imports: object): void;
      getAssemblyExports(name: string): Promise<{ WorksOnMyMachine: { Compiler: { CompilerHost: Host } } }>;
    }>; }; }; };
  };
  const [runtime, loadedSqlite] = await Promise.all([
    // One fixed culture for every player. Otherwise a German browser formats a date as "Nov. 17, 2015".
    // .NET would ask the web host about each of its files at every start, although their names change with their content.
    dotnet.withConfig({ disableNoCacheFetch: true }).withApplicationCulture("en-US").create(),
    loadSqlite(),
  ]);
  sqlite = loadedSqlite;
  // BankDatabase.Query in C# calls this. It gets one flat list: the number of columns, their names, then every cell.
  runtime.setModuleImports("bank-database", {
    query(sql: string, values: SqlValue[]) {
      const { columns, rows } = sqlite.query(database!, sql, values);
      return [columns.length, ...columns, ...rows.flat()];
    },
  });
  host = (await runtime.getAssemblyExports("Compiler.dll")).WorksOnMyMachine.Compiler.CompilerHost;
  await host.Start();

  // The first build is slow, because .NET has to prepare the compiler's own code. Do it before the player needs it.
  database = sqlite.create("");
  const compiled = JSON.parse(host.Compile(Object.keys(warmUp), Object.values(warmUp))) as { success: boolean };
  const tested = compiled.success && JSON.parse(host.RunTests([])) as { success: boolean };
  if (!tested || !tested.success) {
    throw new Error(`The warm-up build failed: ${JSON.stringify(tested || compiled)}`);
  }
  host.OpenPage("/home/a");
}

function handle(request: Exclude<CSharpRequest, { type: "start" }>): void {
  const { names, texts } = request;
  if (request.type === "check") {
    say({ type: "done", compiled: JSON.parse(host.Check(names, texts)) as Json, ran: null });
    return;
  }
  if (request.type === "review") {
    const { oldNames, oldTexts, changed, lines, customers, failingTests } = request;
    const review = host.Review(oldNames, oldTexts, names, texts, changed, lines, customers, failingTests);
    say({ type: "done", compiled: null, ran: JSON.parse(review) as Json });
    return;
  }
  if (request.type === "move limit") {
    say({ type: "done", compiled: null, ran: JSON.parse(host.MoveLimit(names, texts, request.inTests, request.limit, request.step)) as Json });
    return;
  }
  if ("file" in request) {
    const ask = {
      "complete": host.Complete, "describe call": host.DescribeCall, "find definition": host.FindDefinition, "describe name": host.DescribeName,
      "find references": host.FindReferences, "find implementations": host.FindImplementations, "find bases": host.FindBases,
    }[request.type];
    say({ type: "done", compiled: null, ran: JSON.parse(ask(names, texts, request.file, request.line, request.column)) as Json });
    return;
  }
  const compiled = JSON.parse(host.Compile(names, texts)) as { success: boolean };
  if (!compiled.success || request.type === "compile") {
    say({ type: "done", compiled: compiled as unknown as Json, ran: null });
    return;
  }
  if (request.type === "test change") {
    host.RememberLines(request.changed);
  }
  database?.close();
  database = sqlite.fromBytes(request.database);
  say({ type: "running" });
  const ran = JSON.parse(request.type === "open page" ? host.OpenPage(request.path) : host.RunTests(request.type === "build" ? request.only : [])) as { readonly [name: string]: Json };
  const more = request.type === "test change" ? JSON.parse(host.DescribeTests(request.changed, request.lines)) as typeof ran : {};
  say({ type: "done", compiled: compiled as unknown as Json, ran: { ...ran, ...more } });
}

self.onmessage = async ({ data }: MessageEvent<CSharpRequest>) => {
  try {
    if (data.type === "start") {
      await start(data.runtime);
      say({ type: "done", compiled: null, ran: null });
    } else {
      handle(data);
    }
  } catch (error) {
    // Failing tests and crashing pages are ordinary results. Anything that lands here broke the .NET runtime itself.
    say({ type: "broken", message: error instanceof Error ? error.message : String(error) });
  }
};
