import { expect, test } from "vitest";
import type { CSharpBuild, Diagnostic, TestResult } from "../../shared/computer.ts";
import type { GameEvent } from "../../shared/events.ts";
import type { Game } from "../../shared/parts.ts";
import { configurationsOf, listedIn, outputOf, type Project, projectsIn, versionOf } from "../projects.ts";
import { type DeveloperState, newDeveloperState } from "../state.ts";
import { createShell, type ShellTools } from "./shell.ts";

const project = (name: string, uses: readonly string[] = [], more = "") => `<Project>
  <Configuration Condition=" '$(Configuration)' == '' ">Debug</Configuration>
  <PropertyGroup Condition=" '$(Configuration)' == 'Debug' "></PropertyGroup>
  <PropertyGroup Condition=" '$(Configuration)' == 'Release' "></PropertyGroup>
  <AssemblyName>${name}</AssemblyName>${more}
  <!-- <ProjectReference Include="..\\Old\\Old.csproj" /> -->
  ${uses.map((path) => `<ProjectReference Include="${path}">`).join("\n  ")}
</Project>`;
const bank = {
  "Bank.sln": `Project("{F}") = "Bank.Tests", "tests\\Bank.Tests\\Bank.Tests.csproj", "{1}"
EndProject
Project("{F}") = "Bank.Core", "src\\Bank.Core\\Bank.Core.csproj", "{2}"
EndProject
Project("{F}") = "Bank.Server", "src\\Bank.Server\\Bank.Server.csproj", "{3}"
EndProject
	GlobalSection(SolutionConfigurationPlatforms) = preSolution
		Debug|Any CPU = Debug|Any CPU
		Release|Any CPU = Release|Any CPU
	EndGlobalSection`,
  "README.md": "",
  "src/Bank.Core/Bank.Core.csproj": project("Bank.Core"),
  "src/Bank.Core/Money.cs": "class Money {}",
  "src/Bank.Server/Bank.Server.csproj": project("Bank.Server", ["..\\Bank.Core\\Bank.Core.csproj"], "<OutputType>Exe</OutputType>"),
  "src/Bank.Server/Program.cs": "class Program {}",
  "tests/Bank.Tests/Bank.Tests.csproj": project("Bank.Tests", ["..\\..\\src\\Bank.Server\\Bank.Server.csproj"]),
  "tests/Bank.Tests/MoneyTests.cs": "[Test]",
};

const at = (file: string, severity: Diagnostic["severity"], message: string): Diagnostic => ({ file, line: 1, column: 7, severity, code: "CS0001", message });
const passed = (name: string): TestResult => ({ name, crash: null, output: "" });
const failed = (name: string): TestResult => ({ name, crash: { exception: "AssertException", message: "Expected 1", stackTrace: "" }, output: "" });
const OLD = at("src/Bank.Core/Money.cs", "warning", "Old code.");

interface Code { readonly diagnostics?: readonly Diagnostic[]; readonly tests?: readonly TestResult[] }

/** Rash with a compiler that says what the test wants. Every project with an error, and all that use it, has no file. */
function openRash({ diagnostics = [OLD], tests = [passed("MoneyTests.Adds"), passed("DateTests.Ends")] }: Code = {}, files: Record<string, string> = bank) {
  let state: DeveloperState = { ...newDeveloperState(), files, committed: files };
  const events: GameEvent[] = [];
  const studio: string[] = [];
  const now = { diagnostics, tests };
  const compileOrTest = async (kind: "build" | "tests", configuration: string, scope: readonly Project[]): Promise<CSharpBuild> => {
    const errors = now.diagnostics.filter(({ severity }) => severity === "error");
    const all = projectsIn(state.files);
    const broken = new Set<string>();
    for (const { path, folder, references } of all) {
      if (errors.some(({ file }) => file.startsWith(`${folder}/`)) || references.some((other) => broken.has(other))) {
        broken.add(path);
      }
    }
    const finished = all.filter(({ path }) => !broken.has(path));
    state = { ...state, outputs: { ...state.outputs, ...Object.fromEntries(finished.filter((one) => scope.some(({ path }) => path === one.path)).map((one) => [outputOf(one, configuration), versionOf(state.files, one, all)])) } };
    const ran = kind === "tests" && errors.length === 0 ? now.tests : [];
    const outcome = errors.length > 0 ? "did not compile" : ran.some(({ crash }) => crash) ? "tests failed" : "passed";
    return { outcome, projects: finished.map(({ output }) => output), diagnostics: now.diagnostics, tests: ran, reason: null, milliseconds: 1 };
  };
  const game = {
    getState: () => ({ player: { fullName: "Alex Doe" }, clock: { day: "tuesday", minutes: 9 * 60 } }),
    send: (event: GameEvent) => events.push(event),
  } as unknown as Game;
  const tools = {
    whenReady: async () => {},
    compileOrTest,
    build: (kind: "build" | "tests", configuration: string) => { studio.push(`${kind} ${configuration}`); return compileOrTest(kind, configuration, projectsIn(state.files)); },
    keepOutputs: (outputs: Record<string, string>) => { state = { ...state, outputs }; },
  } as unknown as ShellTools;
  const shell = createShell(game, tools, () => state, (change) => { state = { ...state, ...change }; });
  const run = async (line: string) => {
    const { text, exitCode } = await shell.run(line);
    return { text: text.replace(/\u001b\[\d*m/g, ""), exitCode };
  };
  return { run, now, events, studio, state: () => state };
}

test("the projects of a solution come after the projects that they use", () => {
  const all = projectsIn(bank);
  expect(all.map(({ output }) => output)).toEqual(["Bank.Core.dll", "Bank.Server.exe", "Bank.Tests.dll"]);
  expect(listedIn(bank, "Bank.sln")).toEqual(["tests/Bank.Tests/Bank.Tests.csproj", "src/Bank.Core/Bank.Core.csproj", "src/Bank.Server/Bank.Server.csproj"]);
  expect(configurationsOf(bank, "Bank.sln")).toEqual(["Debug", "Release"]);
  expect(configurationsOf(bank, "src/Bank.Core/Bank.Core.csproj")).toEqual(["Debug", "Release"]);
});

test("Build skips what has not changed, with its warnings, and Rebuild says everything again", async () => {
  const { run, state } = openRash();
  const first = await run("mule Bank.sln /t:Build /p:Configuration=Release /v:minimal");
  expect(first).toEqual({ exitCode: 0, text: `  Bank.Core -> src/Bank.Core/bin/Release/Bank.Core.dll
  Bank.Server -> src/Bank.Server/bin/Release/Bank.Server.exe
  Bank.Tests -> tests/Bank.Tests/bin/Release/Bank.Tests.dll
src/Bank.Core/Money.cs(1,7): warning CS0001: Old code.
0 errors, 1 warning
` });
  expect((await run("mule Bank.sln /t:Build /p:Configuration=Release /v:minimal")).text).toBe(`  Bank.Core: nothing has changed, skipped
  Bank.Server: nothing has changed, skipped
  Bank.Tests: nothing has changed, skipped
0 errors, 0 warnings
`);
  expect((await run("mule Bank.sln /t:Rebuild /p:Configuration=Release /v:minimal")).text).toBe(first.text);
  expect((await run('mule Bank.sln "/t:Clean;Build" /p:Configuration=Release /v:minimal')).text).toBe(first.text);
  expect((await run("mule Bank.sln /p:Configuration=Debug /v:minimal")).text).toContain("bin/Debug/Bank.Core.dll");

  await run("echo 'class Program { int x; }' > src/Bank.Server/Program.cs");
  expect((await run("mule Bank.sln /p:Configuration=Release /v:minimal")).text).toBe(`  Bank.Core: nothing has changed, skipped
  Bank.Server -> src/Bank.Server/bin/Release/Bank.Server.exe
  Bank.Tests -> tests/Bank.Tests/bin/Release/Bank.Tests.dll
0 errors, 0 warnings
`);
  expect(Object.keys(state().files).some((path) => path.includes("bin/"))).toBe(false);
});

test("one project brings only the projects that it uses, and leaves Studio alone", async () => {
  const { run, studio, events, now } = openRash();
  now.diagnostics = [OLD, at("tests/Bank.Tests/MoneyTests.cs", "error", "Broken.")];
  const core = await run("mule src/Bank.Server/Bank.Server.csproj /v:m");
  expect(core.exitCode).toBe(0);
  expect(core.text).toBe(`  Bank.Core -> src/Bank.Core/bin/Debug/Bank.Core.dll
  Bank.Server -> src/Bank.Server/bin/Debug/Bank.Server.exe
src/Bank.Core/Money.cs(1,7): warning CS0001: Old code.
0 errors, 1 warning
`);
  expect(studio).toEqual([]);
  expect(events).toEqual([{ type: "code/build-started" }, { type: "code/built", outcome: "passed", unchanged: expect.any(Boolean), partial: true }]);
  const tests = await run("cd tests/Bank.Tests && mule /t:Test /v:minimal");
  expect(tests).toEqual({ exitCode: 1, text: `  Bank.Core: nothing has changed, skipped
  Bank.Server: nothing has changed, skipped
tests/Bank.Tests/MoneyTests.cs(1,7): error CS0001: Broken.
1 error, 0 warnings
` });
  expect(events.at(-1)).toMatchObject({ type: "code/built", outcome: "did not compile" });
});

test("Test builds first, and a filter picks the tests", async () => {
  const { run, studio, events } = openRash({ tests: [passed("MoneyTests.Adds"), failed("DateTests.Ends")] });
  expect(await run("mule tests/Bank.Tests/Bank.Tests.csproj /t:Test /p:Filter=moneytests /v:quiet")).toEqual({ exitCode: 0, text: "src/Bank.Core/Money.cs(1,7): warning CS0001: Old code.\n" });
  expect(events.at(-1), "one test says nothing about the others").toMatchObject({ outcome: "passed", partial: true });
  const all = await run("mule Bank.sln /t:Test /v:minimal");
  expect(all.exitCode).toBe(1);
  expect(all.text).toMatch(/PASS MoneyTests\.Adds\nFAIL DateTests\.Ends\nAssertException: Expected 1\n1 passed, 1 failed\n$/);
  expect(studio).toEqual(["tests Debug"]);
  const none = await run("mule Bank.sln /t:Test /p:Filter=Monye /v:minimal && echo pushed");
  expect(none.exitCode).toBe(1);
  expect(none.text).toContain('No test has "Monye" in its name.');
  expect(none.text).not.toContain("pushed");
  expect((await run("mule src/Bank.Core/Bank.Core.csproj /t:Test /v:minimal")).text).toContain("There are no tests in Bank.Core.csproj.");
  expect(events.map(({ type }) => type)).toEqual(Array(3).fill(["code/build-started", "code/built"]).flat());
});

test("mule build and mule test work in every folder, also on a day from before the solution", async () => {
  const { run } = openRash();
  expect((await run("cd src/Bank.Core && mule build")).text).toMatch(/^ {2}Bank\.Core -> [^]+\n0 errors, 1 warning\n$/);
  expect((await run("mule test /p:Filter=Money")).text).toMatch(/PASS MoneyTests\.Adds\n1 passed, 0 failed\n$/);
  const old = openRash({ diagnostics: [at("Money.cs", "error", "Broken.")] }, { "Money.cs": "" });
  expect(await old.run("mule build")).toEqual({ exitCode: 1, text: "Money.cs(1,7): error CS0001: Broken.\n1 error, 0 warnings\n" });
});

test("a normal build names its steps, and Clean deletes what was built", async () => {
  const { run, state } = openRash({ diagnostics: [] });
  await run("mule build");
  expect((await run("ls src/Bank.Core/bin/Debug && cat src/Bank.Core/bin/Debug/*.dll")).text).toMatch(/^Bank\.Core\.dll\nMZ/);
  expect((await run("mule src/Bank.Core/Bank.Core.csproj /t:Rebuild")).text).toBe(`Mule Build Engine, version 14.0
src/Bank.Core/Bank.Core.csproj, Debug

Clean:
  Deleting src/Bank.Core/bin/Debug/Bank.Core.dll
Build:
  Bank.Core -> src/Bank.Core/bin/Debug/Bank.Core.dll

Build succeeded.
0 errors, 0 warnings
`);
  await run("rm -rf src/Bank.Core/bin");
  expect(Object.keys(state().outputs!)).toEqual(["src/Bank.Server/bin/Debug/Bank.Server.exe", "tests/Bank.Tests/bin/Debug/Bank.Tests.dll"]);
  expect((await run("mule Bank.sln /t:Clean && ls src/Bank.Server")).text).toMatch(/Build succeeded\.\nBank\.Server\.csproj\nProgram\.cs\n$/);
  expect(state().outputs).toEqual({});
});

test.each([
  ["mule Bnak.sln", "MU1009: Project file does not exist.\nSwitch: Bnak.sln"],
  ["mule src\\Bank.Core\\Bank.Core.csproj", "MU1009: Project file does not exist.\nSwitch: srcBank.CoreBank.Core.csproj"],
  ["mule README.md", "MU4025: README.md is not a project and not a solution."],
  ["mule Bank.sln src/Bank.Core/Bank.Core.csproj", "MU1008: Only one project can be specified.\nSwitch: src/Bank.Core/Bank.Core.csproj"],
  ["cd src && mule /t:Rebuild", "MU1003: Specify a project or a solution. The current folder has none."],
  ["cd / && mule /t:Rebuild", "MU1003: Specify a project or a solution. The current folder has none."],
  ["mule Bank.sln /t:Rebild", 'MU4057: The target "Rebild" does not exist in the project. It has Build, Rebuild, Clean and Test.'],
  ["mule Bank.sln /p:Configuration=Relase", 'MU4126: The configuration "Relase" is invalid. Bank.sln has Debug and Release.'],
  ["mule Bank.sln /p:Release", "MU1006: A property needs a name, an equals sign and a value.\nSwitch: /p:Release"],
  ["mule Bank.sln /v:loud", "MU1018: The verbosity is quiet, minimal, normal or detailed.\nSwitch: /v:loud"],
  ["mule Bank.sln /x", "MU1001: Unknown switch.\nSwitch: /x"],
])("mule explains what is wrong with: %s", async (line, message) => {
  const { run, events } = openRash();
  expect(await run(line)).toEqual({ exitCode: 1, text: `MULE : error ${message}\n` });
  expect(events).toEqual([]);
});

test("switches work with a hyphen, in short, and in any mix of capital letters", async () => {
  const { run } = openRash();
  expect((await run("mule Bank.sln -T:rebuild -P:configuration=release -verbosity:M /m /nologo")).text).toContain("bin/Release/Bank.Core.dll");
  expect((await run("mule Bank.sln /t:Clean;Build")).text).toContain("rash: Build: command not found");
  expect((await run("mule")).text).toMatch(/^usage: mule/);
  expect((await run("mule /?")).text).toMatch(/^usage: mule/);
});
