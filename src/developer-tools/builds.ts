// Building the bank's code: C# and TypeScript together, the hidden tests, and what Build Mule writes in its log.

import type { CSharpBuild, Diagnostic, ReactCompiler, SourceFiles, TestResult } from "../shared/computer.ts";
import { type Mission, withHiddenTests } from "../shared/formats/mission.ts";
import type { CSharp } from "./csharp/client.ts";
import { testsLimit } from "./limit-test.ts";

/** Where to find the React compiler. It is asked for late, because services exist only after every part has started. */
interface WithReact {
  readonly services: { readonly react: ReactCompiler };
}

function add(build: CSharpBuild, more: readonly Diagnostic[]): CSharpBuild {
  const diagnostics = [...build.diagnostics, ...more];
  const broken = more.some(({ severity }) => severity === "error");
  return broken ? { ...build, outcome: "did not compile", diagnostics, tests: [], reason: null } : { ...build, diagnostics };
}

export function createBuilds(game: WithReact, csharp: CSharp, freshDatabase: (seedSql: string) => Promise<Uint8Array>) {
  /** Compiles everything and runs nothing. */
  async function compile(files: SourceFiles): Promise<CSharpBuild> {
    const [build, react] = await Promise.all([csharp.compile(files), game.services.react.check(files)]);
    return add(build, react);
  }

  /** Compiles everything and runs the tests that the player can see, or only some of them. */
  async function test(files: SourceFiles, database: Uint8Array, only: readonly string[] = []): Promise<CSharpBuild> {
    const [build, react] = await Promise.all([csharp.build(files, database, only), game.services.react.check(files)]);
    return add(build, react);
  }

  /** Whether this code solves a mission, whatever it looks like (firm rule 3). */
  async function solves(files: SourceFiles, mission: Mission): Promise<boolean> {
    // A new database, so that nobody can solve a ticket by changing data in Rowkeeper.
    const database = await freshDatabase(mission.seedSql);
    if (Object.keys(mission.hiddenTests).length > 0
      && (await csharp.build(withHiddenTests(files, mission), database)).outcome !== "passed") {
      return false;
    }
    // Drawing a page does not look at types, so a mistake that only TypeScript finds would go unnoticed below.
    if (mission.pageChecks.length > 0 && (await game.services.react.check(files)).some(({ severity }) => severity === "error")) {
      return false;
    }
    for (const { path, shows, hides = [] } of mission.pageChecks) {
      const response = await csharp.openPage(files, database, path);
      if (response.kind !== "page") {
        return false;
      }
      const { text, error } = await game.services.react.render(files, response.view, response.data);
      if (error || shows.some((part) => !text.includes(part)) || hides.some((part) => text.includes(part))) {
        return false;
      }
    }
    return true;
  }

  return { compile, test, solves, testsLimit: (files: SourceFiles, mission: Mission) => testsLimit({ csharp, freshDatabase }, files, mission) };
}

export type Builds = ReturnType<typeof createBuilds>;

/** "CustomerLookup.Data -> CustomerLookup.Data.dll" */
export const describeProject = (output: string): string => `${output.replace(/\.\w+$/, "")} -> ${output}`;

/** "2 errors, 1 warning" */
export function countProblems(diagnostics: readonly Diagnostic[]): string {
  const errors = diagnostics.filter(({ severity }) => severity === "error").length;
  const warnings = diagnostics.length - errors;
  return `${errors} error${errors === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}`;
}

/** "3 passed, 1 failed", and "9 did not run" if the player wanted only some of them. */
export function countTests({ tests, skipped }: Pick<CSharpBuild, "tests" | "skipped">): string {
  const failed = tests.filter(({ crash }) => crash).length;
  return `${tests.length - failed} passed, ${failed} failed${skipped ? `, ${skipped} did not run` : ""}`;
}

/**
 * What a test printed with Console.WriteLine, or null if it printed nothing. Printing null gives an empty line. A player
 * who is looking for a mistake has to see that one too.
 */
export function printedBy({ output }: Pick<TestResult, "output">): string | null {
  return output === ""
    ? null
    : output.replace(/\r?\n$/, "").split("\n").map((line) => line.trim() ? line : "(empty line)").join("\n");
}
