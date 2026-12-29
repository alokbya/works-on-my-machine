// Runs the automated checks at the same time, the ones that play the missions after them, and prints each result when it is ready.
//   npm run check                    everything
//   npm run check -- types website   only the named checks
//   npm run check -- folders office  only the browser checks of one folder

import { spawn } from "node:child_process";
import { join } from "node:path";
import { PART_IDS } from "../src/shared/parts.ts";
import { projectFolder } from "./files.ts";

type Step = readonly string[];
const tool = (path: string, ...options: string[]): Step => [join(projectFolder, "node_modules", path), ...options];
const script = (name: string): Step => [join(projectFolder, "checks", name)];

const build = (...options: string[]) => tool("vite/bin/vite.js", "build", "--logLevel", "warn", ...options);
/** The game with `window.game`, and with the example mission as long as mission 1 is not written. */
const buildForChecks = build("--mode", "check", "--outDir", "dist-checks/game", "--emptyOutDir");

const checks: Record<string, readonly Step[]> = {
  types: [tool("typescript/bin/tsc", "--noEmit")],
  tests: [tool("vitest/vitest.mjs", "run")],
  content: [script("content.ts")],
  website: [build(), buildForChecks, script("browser.ts")],
  folders: [buildForChecks, script("folder-browser.ts")],
  reviews: [buildForChecks, script("reviews.ts")],
  missions: [buildForChecks, script("missions.ts")],
  "whole-day": [buildForChecks, script("whole-day.ts")],
  libraries: [script("libraries/check.ts")],
  compiler: [script("compiler/check.ts")],
};

const started = new Map<string, Promise<boolean>>();

/** A step that two checks need runs only once. Vite also refuses to build the same project twice at the same time. */
function runOnce(step: Step, output: string[]): Promise<boolean> {
  const key = step.join(" ");
  const running = started.get(key) ?? run(step, output);
  started.set(key, running);
  return running;
}

function run(step: Step, output: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, step, { cwd: projectFolder });
    child.stdout.on("data", (text: Buffer) => output.push(text.toString()));
    child.stderr.on("data", (text: Buffer) => output.push(text.toString()));
    child.on("close", (code) => resolve(code === 0));
  });
}

const names = process.argv.slice(2);
const folders = names.filter((name) => (PART_IDS as readonly string[]).includes(name));
const wanted = names.filter((name) => !folders.includes(name));
const unknown = wanted.filter((name) => !(name in checks));
if (unknown.length > 0) {
  console.error(`There is no check called ${unknown.join(", ")}. Choose from: ${Object.keys(checks).join(", ")}`);
  process.exit(1);
}

/** These need the C# compiler in public/compiler. Building it once, first, keeps them from building it at the same time. */
const needCompiler = ["website", "folders", "reviews", "missions", "whole-day", "compiler"];
if (wanted.length === 0 || wanted.some((name) => needCompiler.includes(name))) {
  const output: string[] = [];
  if (!await run([join(projectFolder, "src/developer-tools/compiler/build.ts")], output)) {
    console.log(output.join(""));
    process.exit(1);
  }
}

const failed: string[] = [];
async function runCheck([name, steps]: [string, readonly Step[]]): Promise<void> {
  const startedAt = performance.now();
  const output: string[] = [];
  let passed = true;
  for (const step of steps) {
    passed &&= await runOnce(name === "folders" && step[0]?.endsWith(".ts") ? [...step, ...folders] : step, output);
  }
  if (!passed) {
    failed.push(name);
  }
  const seconds = ((performance.now() - startedAt) / 1000).toFixed(0);
  console.log(`\n== ${name}: ${passed ? "passed" : "FAILED"} in ${seconds} s\n${output.join("").trim()}`);
}

const chosen = Object.entries(checks).filter(([name]) => wanted.length === 0 || wanted.includes(name));
const isLast = ([name]: [string, readonly Step[]]) => name === "reviews" || name === "missions" || name === "whole-day";
await Promise.all(chosen.filter((entry) => !isLast(entry)).map(runCheck));
// Playing the missions keeps the computer busy, and some of the other checks measure time. So the missions come last.
await Promise.all(chosen.filter(isLast).map(runCheck));
console.log(failed.length > 0 ? `\nFAILED: ${failed.join(", ")}` : "\nEvery check passed.");
process.exitCode = failed.length > 0 ? 1 : 0;
