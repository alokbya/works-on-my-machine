// Runs every answer of every mission through the real C# compiler in a real browser (rule 4 in section 10 of INTENT.md):
// each correct fix must pass, and each wrong answer must fail in the way its mission says.
//   npm run check -- compiler
//
// The compiler still lives in prototype/. docs/compiler.md says where it goes and when. This file builds it if needed
// and first runs the prototype's own check, which must keep passing until then.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describeBuild } from "../src/shared/build-text.ts";
import type { CSharpBuild, SourceFiles } from "../src/shared/computer.ts";
import { type Answer, type ContentFiles, readMission, withHiddenTests } from "../src/shared/formats/mission.ts";
import { filesWithAnswer, readAnswers } from "./answers.ts";
import { openSite } from "./browser-page.ts";
import { projectFolder, readContent, readFolder } from "./files.ts";
import { missionIds } from "./mission-format.ts";
import { readPrototypeMissions } from "./prototype-missions.ts";
import { createReport } from "./report.ts";

const prototype = join(projectFolder, "prototype");

function run(command: string, ...options: string[]): void {
  const { status } = spawnSync(command, options, { cwd: prototype, stdio: "inherit", shell: command === "npm" });
  if (status !== 0) {
    throw new Error(`${command} ${options.join(" ")} failed in prototype/`);
  }
}

/** Building takes most of a minute, so it only happens when a file that goes into the build has changed. */
function buildPrototype(): void {
  const sources = ["compiler", "bank-support", "web"].map((folder) => readFolder(`prototype/${folder}`));
  const scripts = ["build.mjs", "compress.mjs", "package-lock.json"].map((name) => readFileSync(join(prototype, name), "utf8"));
  const fingerprint = createHash("sha256").update(JSON.stringify([sources, scripts])).digest("hex");
  const stamp = join(prototype, "dist", "built-from.txt");
  if (existsSync(stamp) && readFileSync(stamp, "utf8") === fingerprint) {
    return;
  }
  run("npm", "ci", "--no-audit", "--no-fund");
  run("node", "build.mjs");
  writeFileSync(stamp, fingerprint);
}

/** The result of the prototype's worker, before it is put in the shape that the game's interface uses. */
interface PrototypeResult {
  readonly outcome: CSharpBuild["outcome"];
  readonly compiled?: { readonly diagnostics: CSharpBuild["diagnostics"] };
  readonly tested?: {
    readonly tests: readonly {
      name: string; passed: boolean; exception: string | null; message: string | null; stackTrace: string | null; output: string;
    }[];
  };
  readonly reason?: string;
  readonly milliseconds: number;
}

function toCSharpBuild({ outcome, compiled, tested, reason, milliseconds }: PrototypeResult): CSharpBuild {
  return {
    outcome,
    diagnostics: compiled?.diagnostics ?? [],
    tests: (tested?.tests ?? []).map(({ name, passed, exception, message, stackTrace, output }) => ({
      name,
      crash: passed ? null : { exception: exception ?? "", message: message ?? "", stackTrace: stackTrace ?? "" },
      output,
    })),
    reason: reason ?? null,
    milliseconds,
  };
}

buildPrototype();
run("node", "check/check.mjs");

const { check, finish } = createReport();
const site = await openSite(join(prototype, "dist"));
const { page, problems } = await site.visit();
await page.goto(site.url);
await page.evaluate(async () => {
  const load = (path: string) => import(new URL(path, location.href).href);
  const [{ CompilerClient }, { loadSqlite }] = await Promise.all([load("./compiler-client.js"), load("./database.js")]);
  const compiler = new CompilerClient({ onStarted: () => {} });
  const sqlite = await loadSqlite();
  Object.assign(window, {
    build: (files: SourceFiles, seedSql: string) => compiler.build(files, sqlite.toBytes(sqlite.create(seedSql))),
  });
});

async function build(files: SourceFiles, seedSql: string): Promise<CSharpBuild> {
  return toCSharpBuild(await page.evaluate(
    ([sources, sql]) => (window as unknown as { build(files: SourceFiles, sql: string): Promise<PrototypeResult> }).build(sources, sql),
    [files, seedSql] as const,
  ));
}

function expectResult(name: string, result: CSharpBuild, { outcome, shows = [] }: Answer["build"]): void {
  const text = describeBuild(result);
  const missing = shows.filter((part) => !text.includes(part));
  if (result.outcome !== outcome || missing.length > 0) {
    throw new Error(`${name}: expected "${outcome}"${missing.map((part) => `, showing: ${part}`).join("")}\n`
      + `but the result is "${result.outcome}":\n${text}`);
  }
}

async function checkAnswers(content: ContentFiles, source: string): Promise<void> {
  for (const id of missionIds(content)) {
    const mission = readMission(content, id);
    if (mission.pageChecks.length > 0) {
      await check(`${source}${id}: page checks`, () => {
        throw new Error("Page checks need the React preview, which is not built yet. Extend checks/compiler.ts together with it.");
      });
    }
    for (const answer of readAnswers(content, id).answers) {
      await check(`${source}${id}, ${answer.kind}: ${answer.label}`, async () => {
        const files = filesWithAnswer(content, id, answer.id);
        expectResult("The build", await build(files, mission.seedSql), answer.build);
        if (answer.hiddenTests) {
          expectResult("The hidden tests", await build(withHiddenTests(files, mission), mission.seedSql), answer.hiddenTests);
        }
      });
    }
  }
}

await checkAnswers(readContent(), "");
await checkAnswers(await readPrototypeMissions(), "prototype's ");
await check("Nothing went wrong on the page", () => {
  if (problems.length > 0) {
    throw new Error(problems.join("\n"));
  }
});
await site.close();
finish();
