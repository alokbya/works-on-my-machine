// Runs the C# compiler, the player's code and a copy of the database, away from the page.
// The page stops this whole worker when player code runs for too long.

import { dotnet } from "./compiler/dotnet.js";
import { loadSqlite } from "./database.js";
import { measureDownloads } from "./downloads.js";

const warmUpFiles = {
  "WarmUp.cs": `using System;
using System.Linq;
using ThirdPrairie.Data;
using ThirdPrairie.Testing;

public class WarmUp
{
    [Test]
    public void Runs()
    {
        var day = BankDatabase.Query("SELECT '2015-11-17' AS day").Select(row => row.GetNullableDateTime("day")).Single();
        Assert.AreEqual("Nov 17, 2015", day?.ToString("MMM d, yyyy") ?? "none");
    }
}
`,
};

const milestones = {};
let sqlite;
let database;

const compilerReady = startCompiler();
compilerReady.catch((error) => postMessage({ type: "failed", message: String(error?.message ?? error) + "\n" + (error?.stack ?? "") }));

async function startCompiler() {
  const [runtime, loadedSqlite] = await Promise.all([
    // One fixed culture for every player. Otherwise a German browser formats a date as "Nov. 17, 2015".
    dotnet.withApplicationCulture("en-US").create(),
    loadSqlite(),
  ]);
  sqlite = loadedSqlite;
  milestones.runtime = performance.now();

  runtime.setModuleImports("bank-database", {
    query(sql, values) {
      const { columns, rows } = sqlite.query(database, sql, values);
      return [columns.length, ...columns, ...rows.flat()];
    },
  });
  const { WorksOnMyMachine } = await runtime.getAssemblyExports("Compiler.dll");
  const host = WorksOnMyMachine.Compiler.CompilerHost;
  await host.Start();
  milestones.compiler = performance.now();

  // The first compile is slow because .NET has to prepare the compiler's own code. Do it before the player needs it.
  database = sqlite.create();
  const build = JSON.parse(host.Compile(Object.keys(warmUpFiles), Object.values(warmUpFiles)));
  const tests = build.success ? JSON.parse(host.RunTests()) : null;
  if (!tests?.success) {
    throw new Error(`The warm-up build failed: ${JSON.stringify(build.success ? tests : build)}`);
  }
  milestones.ready = performance.now();

  postMessage({ type: "ready", milestones, downloads: measureDownloads() });
  return host;
}

onmessage = async ({ data }) => {
  const host = await compilerReady;
  const { id, files, databaseBytes } = data;
  try {
    const compiled = JSON.parse(host.Compile(Object.keys(files), Object.values(files)));
    postMessage({ type: "compiled", id, compiled });
    if (compiled.success) {
      database.close();
      database = sqlite.fromBytes(databaseBytes);
      postMessage({ type: "running", id });
      postMessage({ type: "tested", id, tested: JSON.parse(host.RunTests()) });
    }
  } catch (error) {
    // Failing tests are ordinary results. Anything that lands here broke the .NET runtime itself.
    postMessage({ type: "crashed", id, message: String(error?.message ?? error) });
  }
};
