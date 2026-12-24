// Building the bank's code: C# and TypeScript together, the hidden tests, and what Build Mule writes in its log.

import type { CSharpBuild, Diagnostic, Services, SourceFiles } from "../shared/computer.ts";
import { type Mission, withHiddenTests } from "../shared/formats/mission.ts";
import type { Game } from "../shared/parts.ts";
import type { CSharp } from "./csharp/client.ts";

/** The type errors in the bank's React pages, or none as long as the React preview is not built. */
export async function checkReact(services: Services, files: SourceFiles): Promise<readonly Diagnostic[]> {
  let check;
  try {
    check = services.react.check;
  } catch {
    return []; // src/shared/not-built.ts stands in for the service.
  }
  return check(files);
}

function add(build: CSharpBuild, more: readonly Diagnostic[]): CSharpBuild {
  const diagnostics = [...build.diagnostics, ...more];
  const broken = more.some(({ severity }) => severity === "error");
  return broken ? { ...build, outcome: "did not compile", diagnostics, tests: [], reason: null } : { ...build, diagnostics };
}

export function createBuilds(game: Game, csharp: CSharp, freshDatabase: (seedSql: string) => Promise<Uint8Array>) {
  /** Compiles everything and runs nothing. */
  async function compile(files: SourceFiles): Promise<CSharpBuild> {
    const started = performance.now();
    const [diagnostics, react] = await Promise.all([csharp.check(files), checkReact(game.services, files)]);
    const outcome = diagnostics.some(({ severity }) => severity === "error") ? "did not compile" : "passed";
    return add({ outcome, diagnostics, tests: [], reason: null, milliseconds: performance.now() - started }, react);
  }

  /** Compiles everything and runs the tests that the player can see. */
  async function test(files: SourceFiles, database: Uint8Array): Promise<CSharpBuild> {
    const [build, react] = await Promise.all([csharp.build(files, database), checkReact(game.services, files)]);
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
    if (mission.pageChecks.length > 0 && (await checkReact(game.services, files)).some(({ severity }) => severity === "error")) {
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

  return { compile, test, solves };
}

export type Builds = ReturnType<typeof createBuilds>;

/** "2 errors, 1 warning" */
export function countProblems(diagnostics: readonly Diagnostic[]): string {
  const errors = diagnostics.filter(({ severity }) => severity === "error").length;
  const warnings = diagnostics.length - errors;
  return `${errors} error${errors === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}`;
}

/** "3 passed, 1 failed" */
export function countTests({ tests }: Pick<CSharpBuild, "tests">): string {
  const failed = tests.filter(({ crash }) => crash).length;
  return `${tests.length - failed} passed, ${failed} failed`;
}
