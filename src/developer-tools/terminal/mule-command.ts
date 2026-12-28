// The mule command of Rash: builds one project or the whole solution, with the switches of a build tool from 2015.
//
// The compiler always compiles everything, so a result never depends on an earlier build. What was built before only
// decides what mule says: "Build" is silent about a project that has not changed, and so are its warnings.

import { describeBuild } from "../../shared/build-text.ts";
import type { BuildOutcome, CSharpBuild, SourceFiles } from "../../shared/computer.ts";
import type { Game } from "../../shared/parts.ts";
import { countProblems, countTests } from "../builds.ts";
import { fileName, folderOf } from "../paths.ts";
import { configurationsOf, listedIn, outputOf, projectOf, type Project, projectsIn, versionOf, withReferences } from "../projects.ts";
import { changedFiles, type DeveloperState } from "../state.ts";
import type { Tools } from "../tools.ts";

const VERBOSITIES = ["quiet", "minimal", "normal", "detailed"] as const;
type Verbosity = (typeof VERBOSITIES)[number];
/** What a target does, step by step. */
const TARGETS = { Build: ["Build"], Rebuild: ["Clean", "Build"], Clean: ["Clean"], Test: ["Build", "Test"] } as const;
type Step = (typeof TARGETS)[keyof typeof TARGETS][number];
/** What works in a real build and changes nothing here. */
const WITHOUT_EFFECT = /^(m|maxcpucount|nologo|nr|nodereuse)$/;

/** What Tab offers after a slash or a hyphen. */
export const SWITCHES: readonly string[] = [
  ...Object.keys(TARGETS).map((name) => `t:${name}`), "p:Configuration=Debug", "p:Configuration=Release", ...VERBOSITIES.map((name) => `v:${name}`),
];

export const HELP = `usage: mule [project or solution] [switches]

  /t:<target>        What to do: Build, Rebuild, Clean or Test.
                     Build skips every project that has not changed, and is
                     silent about its warnings. Rebuild compiles everything
                     again. Test builds first.
                     Two targets need a semicolon, and the semicolon needs
                     quotes: "/t:Clean;Build"
  /p:<name>=<value>  A property. Configuration is Debug or Release. Filter
                     picks tests by a part of their name.
  /v:<level>         How much mule says: quiet, minimal, normal or detailed.

Without a project, mule takes the one in the current folder.

For people in a hurry, "mule build" and "mule test" work in every folder, and
take the whole solution.
`;

interface Wanted {
  /** "build" or "test" in front of everything else. */
  readonly short: boolean;
  readonly project: string | null;
  readonly steps: readonly Step[];
  /** Names in small letters, because mule does not look at capital letters. */
  readonly properties: ReadonlyMap<string, string>;
  readonly verbosity: Verbosity;
}

/** Ends the command with an error in the style of build tools. */
class Refused extends Error {}
const refuse = (code: string, message: string, given?: string): never => {
  throw new Refused(`MULE : error MU${code}: ${message}${given === undefined ? "" : `\nSwitch: ${given}`}\n`);
};

/** A name that may be shorter, such as "/v:m", and in any mix of capital letters. */
const nameIn = <Name extends string>(names: readonly Name[], given: string, short = false): Name | undefined =>
  names.find((name) => name.toLowerCase() === given.toLowerCase() || short && given !== "" && name.startsWith(given.toLowerCase()));

const unquoted = (text: string) => text.trim().replace(/^"(.*)"$/, "$1");
const isShort = (word: string | undefined): word is "build" | "test" => word === "build" || word === "test";

function read(args: readonly string[]): Wanted {
  const [first] = args;
  const short = isShort(first);
  const steps = new Set<Step>();
  const properties = new Map<string, string>();
  const projects: string[] = [];
  let verbosity: Verbosity = short ? "minimal" : "normal";
  for (const arg of short ? args.slice(1) : args) {
    const [, name, value = ""] = /^(?:\/|--?)([a-z]+)(?::(.*))?$/is.exec(arg) ?? [];
    switch (name?.toLowerCase()) {
      case undefined:
        projects.push(arg);
        break;
      case "t":
      case "target":
        for (const target of value.split(/[;,]/).map(unquoted).filter(Boolean)) {
          const known = nameIn(Object.keys(TARGETS) as (keyof typeof TARGETS)[], target)
            ?? refuse("4057", `The target "${target}" does not exist in the project. It has Build, Rebuild, Clean and Test.`);
          TARGETS[known].forEach((step) => steps.add(step));
        }
        if (steps.size === 0) {
          refuse("1005", "Specify a target.", arg);
        }
        break;
      case "p":
      case "property":
        for (const property of value.split(/[;,]/)) {
          const [, key, text] = /^\s*([\w.]+)\s*=(.*)$/s.exec(property) ?? refuse("1006", "A property needs a name, an equals sign and a value.", arg);
          properties.set(key!.toLowerCase(), unquoted(text!));
        }
        break;
      case "v":
      case "verbosity":
        verbosity = nameIn(VERBOSITIES, value, true) ?? (/^diag/i.test(value) ? "detailed" : refuse("1018", "The verbosity is quiet, minimal, normal or detailed.", arg));
        break;
      default:
        if (!WITHOUT_EFFECT.test(name!.toLowerCase())) {
          refuse("1001", "Unknown switch.", arg);
        }
    }
  }
  if (projects.length > 1) {
    refuse("1008", "Only one project can be specified.", projects[1]);
  }
  if (first === "test") {
    TARGETS.Test.forEach((step) => steps.add(step));
  }
  return { short, project: projects[0] ?? null, steps: steps.size > 0 ? [...steps] : ["Build"], properties, verbosity };
}

/** The solution or the project that the player means. Null: all of the code, as on days from before the bank had a solution. */
function find(files: SourceFiles, { project, short }: Wanted, pathInRepo: (name: string) => string | null): string | null {
  if (project !== null) {
    const path = pathInRepo(project);
    if (path === null || files[path] === undefined) {
      return refuse("1009", "Project file does not exist.", project);
    }
    return /\.(sln|csproj)$/.test(path) ? path : refuse("4025", `${project} is not a project and not a solution.`);
  }
  const folder = short ? "" : pathInRepo(".");
  const here = (ending: string) => Object.keys(files).filter((path) => path.endsWith(ending) && folderOf(path) === folder);
  const [solutions, projects] = [here(".sln"), here(".csproj")];
  const found = solutions.length > 0 ? solutions : projects;
  if (found.length > 1) {
    refuse("1011", `Specify which one to use, because this folder has ${found.map(fileName).join(" and ")}.`);
  }
  return found[0] ?? (short ? null : refuse("1003", "Specify a project or a solution. The current folder has none."));
}

const colored = (text: string) => text.replace(/^PASS/gm, "\u001b[32mPASS\u001b[0m").replace(/^FAIL/gm, "\u001b[31mFAIL\u001b[0m");

interface Options {
  readonly game: Pick<Game, "send">;
  readonly tools: Pick<Tools, "build" | "compileOrTest" | "keepOutputs">;
  readonly state: () => DeveloperState;
}

export function createMuleCommand({ game, tools, state }: Options) {
  /** `pathInRepo` finds a file from the folder that the player is in. Null: outside of the repository. */
  async function run(args: readonly string[], pathInRepo: (name: string) => string | null): Promise<{ stdout: string; exitCode: number }> {
    const wanted = read(args);
    const { steps, properties, verbosity } = wanted;
    const { files } = state();
    const path = find(files, wanted, pathInRepo);
    const all = projectsIn(files);
    const isProject = path?.endsWith(".csproj") ?? false;
    const scope: readonly Project[] = path === null ? all : withReferences(all, isProject ? [path] : listedIn(files, path));

    const known = path === null ? ["Debug", "Release"] : configurationsOf(files, path);
    const given = properties.get("configuration") || "Debug";
    const configuration = nameIn(known, given)
      ?? refuse("4126", `The configuration "${given}" is invalid. ${path ? fileName(path) : "The code"} has ${known.join(" and ") || "none"}.`);
    const filter = properties.get("filter")?.toLowerCase() ?? "";

    const says: { readonly step?: Step; readonly text: string }[] = [];
    if (steps.includes("Clean")) {
      const outputs = { ...state().outputs };
      const old = scope.map((project) => outputOf(project, configuration)).filter((output) => output in outputs);
      for (const output of old) {
        delete outputs[output];
      }
      tools.keepOutputs(outputs);
      says.push({ step: "Clean", text: old.map((output) => `  Deleting ${output}`).join("\n") || "  There was nothing to delete." });
    }
    let outcome: BuildOutcome = "passed";
    let summary = "";
    if (steps.includes("Build")) {
      const { outputs = {} } = state();
      const skipped = scope.filter((project) => outputs[outputOf(project, configuration)] === versionOf(files, project, all));
      const kind = steps.includes("Test") ? "tests" : "build";
      // Studio shows the results of the whole solution, and nothing that is only a part of it.
      const isWhole = !isProject && !filter;
      if (!isWhole) {
        game.send({ type: "code/build-started" });
      }
      const build = isWhole ? await tools.build(kind, configuration) : await tools.compileOrTest(kind, configuration, scope, !isProject);
      const mine = onlyAbout(build, isProject ? scope : null, all, isProject && !isTests(files, path!) ? null : filter);
      outcome = mine.outcome;
      if (!isWhole) {
        game.send({ type: "code/built", outcome, unchanged: changedFiles({ ...state(), files }).length === 0, partial: true });
      }
      const finished = scope.filter((project) => build.projects?.some((output) => output === project.output));
      const said: CSharpBuild = { ...mine, tests: [], reason: null, diagnostics: mine.diagnostics.filter(({ file }) => !skipped.includes(projectOf(all, file)!)) };
      const about = finished.map((project) => skipped.includes(project)
        ? `  ${project.name}: nothing has changed, skipped`
        : `  ${project.name} -> ${outputOf(project, configuration)}${verbosity === "detailed" ? describeSources(files, project) : ""}`);
      says.push({ step: "Build", text: [...verbosity === "quiet" ? [] : about, describeBuild(said)].filter(Boolean).join("\n") });
      summary = countProblems(said.diagnostics);
      if (mine.outcome === "stopped") {
        says.push({ text: mine.reason ?? "" });
      } else if (kind === "tests" && mine.outcome !== "did not compile") {
        const shown = verbosity === "quiet" ? mine.tests.filter(({ crash }) => crash) : mine.tests;
        says.push({ step: "Test", text: colored(describeBuild({ ...mine, diagnostics: [], tests: shown })) });
        summary = countTests(mine);
        if (mine.tests.length === 0) {
          outcome = "tests failed"; // Otherwise "&& git push" would go on after nothing was tested.
          says.push({ text: build.outcome === "did not compile" ? "  Another project does not compile, so no test could run." : filter ? `  No test has "${properties.get("filter")}" in its name.` : `  There are no tests in ${path ? fileName(path) : "the code"}.` });
        }
      }
    }

    const detailed = verbosity === "normal" || verbosity === "detailed";
    const body = says.filter(({ step, text }) => text && (detailed || step !== "Clean"))
      .map(({ step, text }) => detailed && step ? `${step}:\n${text}` : text);
    const lines = detailed
      ? [`Mule Build Engine, version 14.0\n${path ?? "All of the code"}, ${configuration}\n`, ...body, `\nBuild ${outcome === "passed" ? "succeeded" : "FAILED"}.`, summary]
      : [...body, verbosity === "quiet" && outcome === "passed" ? "" : summary];
    const stdout = lines.filter(Boolean).join("\n");
    return { stdout: stdout && `${stdout}\n`, exitCode: outcome === "passed" ? 0 : 1 };
  }

  return async (args: readonly string[], pathInRepo: (name: string) => string | null): Promise<{ stdout: string; stderr: string; exitCode: number }> => {
    if (args.length === 0 || args.some((arg) => /^([/-]\?|--?h(elp)?|\/h(elp)?|help)$/i.test(arg))) {
      return { stdout: HELP, stderr: "", exitCode: 0 };
    }
    try {
      return { stderr: "", ...await run(args, pathInRepo) };
    } catch (error) {
      if (error instanceof Refused) {
        return { stdout: "", stderr: error.message, exitCode: 1 };
      }
      throw error;
    }
  };
}

/** Whether a project has tests of its own. */
const isTests = (files: SourceFiles, path: string): boolean =>
  Object.entries(files).some(([file, text]) => file.startsWith(`${folderOf(path)}/`) && file.endsWith(".cs") && text.includes("[Test]"));

function describeSources(files: SourceFiles, { folder, references }: Project): string {
  const count = Object.keys(files).filter((file) => file.startsWith(`${folder}/`) && file.endsWith(".cs")).length;
  const uses = references.map((reference) => fileName(reference).replace(/\.csproj$/, "")).join(" and ");
  return `\n    ${count} C# files${uses && `, with ${uses}`}`;
}

/**
 * The part of a build that is about these projects. Null: all of it. `filter`: only tests with this in their name, or
 * null for a project without tests.
 */
function onlyAbout(build: CSharpBuild, scope: readonly Project[] | null, all: readonly Project[], filter: string | null): CSharpBuild {
  const diagnostics = scope ? build.diagnostics.filter(({ file }) => scope.includes(projectOf(all, file)!)) : build.diagnostics;
  const tests = filter === null ? [] : build.tests.filter(({ name }) => name.toLowerCase().includes(filter));
  const outcome: BuildOutcome = build.outcome === "stopped" ? "stopped"
    : diagnostics.some(({ severity }) => severity === "error") ? "did not compile"
    : tests.some(({ crash }) => crash) ? "tests failed"
    : "passed";
  return { ...build, diagnostics, tests, outcome };
}
