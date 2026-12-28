// The bank's solution: projects that use each other, a server that starts in Program.cs, and going to a definition.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { describeBuild, describeCrash } from "../../src/shared/build-text.ts";
import type { SiteResponse, SourceFiles } from "../../src/shared/computer.ts";
import { BANK } from "../bank-files.ts";
import type {} from "./main.ts";

/** The bank's code as it was in days that began before it had projects. Those days keep it, and can still be played. */
const oldCode: SourceFiles = {
  "Greeting.cs": `using System;
using System.Linq;
using ThirdPrairie.Data;
using ThirdPrairie.Web;

public static class Greeting
{
    [Route("/")]
    [Route("/customers/{id}")]
    public static Page Show(int id)
    {
        var name = BankDatabase.Query("SELECT name FROM customers WHERE id = ?", id).Single().GetString("name");
        return Page.Show("Greeting.tsx", new { Text = "Hello " + name });
    }
}
`,
  "tests/GreetingTests.cs": `using ThirdPrairie.Testing;
using ThirdPrairie.Web;

public class GreetingTests
{
    [Test]
    public void SaysHello()
    {
        Assert.AreEqual("Greeting.tsx", Site.Open("/customers/1").View);
    }
}
`,
};

/** The bank's only warning, which is there on purpose: the rebuild target shows it, and Build hides it (PPL-6). */
const OLD_WARNING = ["src/CustomerLookup.Data/Properties/AssemblyInfo.cs", "CS1030"] as const;

export async function checkProjects(page: Page, check: (name: string, action: () => unknown) => Promise<void>, files: SourceFiles): Promise<void> {
  const build = (all: SourceFiles) => page.evaluate((code) => window.compilerPage.build(code), all);
  const open = (all: SourceFiles, path: string): Promise<SiteResponse> =>
    page.evaluate(([code, address]) => window.compilerPage.openPage(code, address), [all, path] as const);
  const change = (name: string, piece: string, by: string): SourceFiles => {
    assert.ok(files[name]?.includes(piece), `${name} does not contain: ${piece}`);
    return { ...files, [name]: files[name]!.replace(piece, () => by) };
  };
  const crashOf = (response: SiteResponse) => response.kind === "crashed" ? describeCrash(response.crash) : JSON.stringify(response);

  await check("Every project of the solution becomes a file, and the server is a program", async () => {
    const result = await build(files);
    assert.equal(result.outcome, "passed", describeBuild(result));
    assert.deepEqual(result.projects, ["CustomerLookup.Core.dll", "CustomerLookup.Data.dll", "CustomerLookup.Server.exe", "CustomerLookup.Tests.dll"]);
    assert.deepEqual(result.diagnostics.map(({ file, code, severity }) => [file, code, severity]), [[...OLD_WARNING, "warning"]]);
  });
  await check("A mistake in one project stops only the projects that use it", async () => {
    const result = await build(change(BANK.accountRepository, "_database = database;", "_database = databse;"));
    assert.deepEqual(result.projects, ["CustomerLookup.Core.dll"]);
    assert.deepEqual(result.diagnostics.map(({ file, code }) => [file, code]), [OLD_WARNING, [BANK.accountRepository, "CS0103"]]);
  });
  await check("A project only knows the projects that its .csproj file names", async () => {
    const result = await build(change(BANK.serverProject, "<ProjectReference Include=\"..\\CustomerLookup.Data\\CustomerLookup.Data.csproj\">", "<Forgotten>"));
    assert.equal(result.outcome, "did not compile");
    assert.ok(result.diagnostics.some(({ file, code }) => file === BANK.controllerFactory && code === "CS0234"), describeBuild(result));
  });

  await check("The server says what it does in its window", async () => {
    const { output } = await open(files, "/customers/2");
    assert.equal(output, "Customer lookup is listening on http://localhost:5000/\nGET /customers/2 200\n");
    assert.equal((await open(files, "/customers/99")).output?.split("\n")[1], "GET /customers/99 404");
  });
  await check("What Console.WriteLine prints in the middle of a request is there too", async () => {
    const response = await open(change(BANK.accountRow, "Number = account.Id;", `Number = account.Id; System.Console.WriteLine("account " + account.Id);`), "/customers/2");
    assert.match(response.output ?? "", /listening[^]*\naccount \d+\nGET \/customers\/2 200/);
  });
  await check("The tests use the App.config of their own project, and pages in the same run use the server's", async () => {
    const renamed = (name: string) => change(name, '"CustomerDatabase"', '"Database"');
    const failed = async (all: SourceFiles) => (await build(all)).tests.filter(({ crash }) => crash?.exception === "NullReferenceException").map(({ name }) => name.split(".")[0]);
    assert.deepEqual([...new Set(await failed(renamed(BANK.serverConfig)))].sort(), ["AddressTests"]);
    assert.deepEqual([...new Set(await failed(renamed(BANK.testsConfig)))].sort(), ["BranchPageTests", "CustomerPageTests", "CustomerRepositoryTests", "MonthTests", "StatementTests"]);
  });
  await check("One test or one class runs alone, and the result counts the others", async () => {
    const buildOnly = (only: string[]) => page.evaluate(([code, names]) => window.compilerPage.build(code, names), [files, only] as const);
    const all = await build(files);
    assert.equal(all.skipped, undefined);
    const { name } = all.tests[0]!;
    const className = name.split(".")[0]!;
    const inClass = all.tests.filter((test) => test.name.startsWith(`${className}.`)).map((test) => test.name);
    const one = await buildOnly([name]);
    assert.deepEqual([one.tests.map((test) => test.name), one.skipped, one.outcome], [[name], all.tests.length - 1, all.tests[0]!.crash ? "tests failed" : "passed"]);
    const some = await buildOnly([className]);
    assert.deepEqual([some.tests.map((test) => test.name), some.skipped], [inClass, all.tests.length - inClass.length || undefined]);
    const none = await buildOnly(["NoTests.Here"]);
    assert.deepEqual([none.tests, none.skipped, none.outcome], [[], all.tests.length, "tests failed"]);
  });
  await check("The server uses its App.config", async () => {
    const { output } = await open(change(BANK.serverConfig, "localhost:5000", "localhost:8080"), "/customers");
    assert.match(output ?? "", /listening on http:\/\/localhost:8080\//);
    assert.match(crashOf(await open(change(BANK.serverConfig, `<add key="ListenOn" value="http://localhost:5000/" />`, ""), "/customers")),
      /^ArgumentException: The server cannot listen on ''[^]*at CustomerLookup\.Server\.Program\.Main\(String\[\] args\) in src\/CustomerLookup\.Server\/Program\.cs:line 13/);
  });
  await check("A server that crashes while it starts shows the way from Program.cs", async () => {
    assert.match(crashOf(await open(change(BANK.startup, `app.UseRequestLog(new ConsoleRequestLog());`, "string text = null; text.Trim();"), "/customers")),
      /^NullReferenceException: [^]*at CustomerLookup\.Server\.Startup\.Configuration\(WebApplication app\) in [^]*at CustomerLookup\.Server\.Program\.Main\(/);
  });
  await check("A program that ends before it answers says so", async () => {
    assert.match(crashOf(await open(change(BANK.program, "server.WaitForShutdown();", ""), "/customers")), /^InvalidOperationException: The program ended before its server answered\./);
  });
  await check("A program without a Main method does not compile, and the message names the project", async () => {
    const result = await build(change(BANK.program, "void Main(", "void Start("));
    assert.deepEqual(result.diagnostics.map(({ file, code }) => [file, code]), [OLD_WARNING, [BANK.serverProject, "CS5001"]]);
  });
  await check("A new address in Startup.cs opens a new page", async () => {
    const response = await open(change(BANK.startup, `app.Routes.Map("/",`, `app.Routes.Map("/everybody", controller: "Customers", action: "Index");\n            app.Routes.Map("/",`), "/everybody");
    assert.equal(response.kind === "page" && response.view, BANK.customerList, JSON.stringify(response));
  });
  await check("What a run leaves in a static field is gone in the next run", async () => {
    const counting = change(BANK.accountRow, "Number = account.Id;", "Number = ++Runs;");
    const code = { ...counting, [BANK.accountRow]: counting[BANK.accountRow]!.replace("public int Number { get; }", "private static int Runs;\n        public int Number { get; }") };
    for (const _round of [1, 2]) {
      const response = await open(code, "/customers/2");
      assert.match(JSON.stringify(response), /"number":1,/);
    }
  });

  await check("Days from before the bank had projects still build, and open their pages", async () => {
    const result = await build(oldCode);
    assert.equal(result.outcome, "passed", describeBuild(result));
    const response = await open(oldCode, "/customers/2");
    assert.ok(response.kind === "page", JSON.stringify(response));
    assert.deepEqual([response.view, response.data], ["Greeting.tsx", { text: "Hello Walter Lindqvist" }]);
  });

  /** The place between the first two letters of a name, in or after the text `line`. */
  const placeOf = (code: SourceFiles, file: string, line: string, name: string) => {
    const lines = code[file]!.split("\n");
    const at = lines.findIndex((text) => text.includes(line));
    assert.ok(at >= 0, `${file} has no line with: ${line}`);
    return [code, file, at + 1, lines[at]!.indexOf(name, lines[at]!.indexOf(line)) + 2] as const;
  };
  const definition = async (file: string, line: string, name: string) => {
    const place = await page.evaluate((question) => window.compilerPage.findDefinition(...question), placeOf(files, file, line, name));
    return place && [place.file, files[place.file]!.split("\n")[place.line - 1]!.slice(place.column - 1, place.endColumn - 1)];
  };
  await check("Go to definition finds names in other files and projects, and nothing for .NET's own names", async () => {
    assert.deepEqual(await definition(BANK.accountRow, "Closed = ClosingDate(account)", "ClosingDate"), [BANK.accountRow, "ClosingDate"]);
    assert.deepEqual(await definition(BANK.accountRow, "return account.ClosedOn", "ClosedOn"), ["src/CustomerLookup.Core/Accounts/Account.cs", "ClosedOn"]);
    assert.deepEqual(await definition(BANK.program, "Start<Startup>", "Startup"), [BANK.startup, "Startup"]);
    assert.deepEqual(await definition(BANK.controllerFactory, "new CustomersController(", "CustomersController"), ["src/CustomerLookup.Server/Controllers/CustomersController.cs", "CustomersController"]);
    assert.equal(await definition(BANK.program, "Console.WriteLine", "WriteLine"), null);
    assert.equal(await definition(BANK.program, "public static void Main", "public"), null);
  });

  const description = async (code: SourceFiles, file: string, line: string, name: string) => {
    const place = placeOf(code, file, line, name);
    const found = await page.evaluate((question) => window.compilerPage.describeName(...question), place);
    if (found) {
      assert.equal(place[0][file]!.split("\n")[place[2] - 1]!.slice(found.column - 1, found.endColumn - 1), name);
    }
    return found && [found.signature, found.documentation];
  };
  await check("The mouse over a name shows its type, and what the bank's code or its framework says about it", async () => {
    assert.deepEqual(await description(files, BANK.accountRow, "return account.ClosedOn", "account"), ["(parameter) Account account", ""]);
    assert.deepEqual(await description(files, BANK.accountRow, "return account.ClosedOn", "ClosedOn"),
      ["DateTime? Account.ClosedOn { get; set; }", ""]);
    assert.deepEqual(await description(files, BANK.accountRow, "class AccountRow", "AccountRow"),
      ["class CustomerLookup.Server.Models.AccountRow", "One row in the table of accounts, as the page shows it."]);
    assert.deepEqual(await description(files, BANK.startup, "new Database(", "Database"),
      ["Database.Database(string connectionString)", "The database of one application, opened with the connection string from its App.config."]);
    assert.deepEqual(await description(files, BANK.program, "Console.WriteLine", "WriteLine"), ["void Console.WriteLine(string value) (+ 17 more)", ""]);
    assert.equal(await description(files, BANK.program, "public static void Main", "public"), null);
  });
  await check("It also knows variables, constants and lambdas, in code that is not finished", async () => {
    const { [BANK.accountRow]: row = "", ...others } = change(BANK.accountRow, "return account.ClosedOn", `const int most = 5;
            var days = new[] { 1, 2 }.Where(day => day < most).ToList();
            Missing.Call(account.
            return account.ClosedOn`);
    const code = { ...others, [BANK.accountRow]: `using System.Linq;\n${row}` };
    const say = (line: string, name: string) => description(code, BANK.accountRow, line, name);
    assert.deepEqual(await say("var days =", "var"), ["class System.Collections.Generic.List<int>", ""]);
    assert.deepEqual(await say("var days =", "days"), ["(local variable) List<int> days", ""]);
    assert.deepEqual(await say("Where(day =>", "Where"), ["(extension) IEnumerable<int> Where(Func<int, bool> predicate) (+ 1 more)", ""]);
    assert.deepEqual(await say("Where(day =>", "day"), ["(parameter) int day", ""]);
    assert.deepEqual(await say("< most", "most"), ["(local constant) int most = 5", ""]);
    assert.equal(await say("Missing.Call", "Missing"), null);
  });
}
