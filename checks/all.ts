// Runs every automated check at the same time and prints each result when it is ready.
//   npm run check                    everything
//   npm run check -- types website   only the named checks

import { spawn } from "node:child_process";
import { join } from "node:path";
import { projectFolder } from "./files.ts";

type Step = readonly string[];
const tool = (path: string, ...options: string[]): Step => [join(projectFolder, "node_modules", path), ...options];
const script = (name: string): Step => [join(projectFolder, "checks", name)];

const checks: Record<string, readonly Step[]> = {
  types: [tool("typescript/bin/tsc", "--noEmit")],
  tests: [tool("vitest/vitest.mjs", "run")],
  content: [script("content.ts")],
  website: [tool("vite/bin/vite.js", "build", "--logLevel", "warn"), script("browser.ts")],
  libraries: [script("libraries/check.ts")],
  compiler: [script("compiler.ts")],
};

function run(step: Step, output: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, step, { cwd: projectFolder });
    child.stdout.on("data", (text: Buffer) => output.push(text.toString()));
    child.stderr.on("data", (text: Buffer) => output.push(text.toString()));
    child.on("close", (code) => resolve(code === 0));
  });
}

const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !(name in checks));
if (unknown.length > 0) {
  console.error(`There is no check called ${unknown.join(", ")}. Choose from: ${Object.keys(checks).join(", ")}`);
  process.exit(1);
}

const failed: string[] = [];
await Promise.all(
  Object.entries(checks)
    .filter(([name]) => wanted.length === 0 || wanted.includes(name))
    .map(async ([name, steps]) => {
      const started = performance.now();
      const output: string[] = [];
      let passed = true;
      for (const step of steps) {
        passed &&= await run(step, output);
      }
      if (!passed) {
        failed.push(name);
      }
      const seconds = ((performance.now() - started) / 1000).toFixed(0);
      console.log(`\n== ${name}: ${passed ? "passed" : "FAILED"} in ${seconds} s\n${output.join("").trim()}`);
    }),
);
console.log(failed.length > 0 ? `\nFAILED: ${failed.join(", ")}` : "\nEvery check passed.");
process.exitCode = failed.length > 0 ? 1 : 0;
