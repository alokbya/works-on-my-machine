// Runs C# from the pages through the real compiler. That takes about ten seconds and needs the .NET SDK, so the results
// are kept in csharp-results.json, and only code that is not in there runs again. Nobody writes that file by hand.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface CSharpResult {
  /** Such as "CS1002: ; expected". */
  readonly errors: readonly string[];
  /** What the program printed. An exception that ends the program is the last line. */
  readonly output: string;
}

const FILE = join(import.meta.dirname, "csharp-results.json");
type Stored = Readonly<Record<string, CSharpResult & { readonly code: string }>>;
const fingerprint = (code: string) => createHash("sha256").update(code).digest("hex").slice(0, 16);

/** The result of each program. The keys are names for the programs. `libraries` has the code of a package for those that use one. */
export function runCSharp(programs: Readonly<Record<string, string>>, libraries: Readonly<Record<string, string>> = {}): Readonly<Record<string, CSharpResult>> {
  const stored: Stored = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) as Stored : {};
  const names = Object.keys(programs);
  const fingerprintOf = (name: string) => fingerprint(programs[name]! + (libraries[name] ?? ""));
  if (names.every((name) => stored[name]?.code === fingerprintOf(name)) && Object.keys(stored).length === names.length) {
    return stored;
  }
  if (process.env["CI"]) {
    throw new Error("C# on the pages has changed. Run `npm run check -- tests` on a computer with the .NET SDK, and commit csharp-results.json.");
  }
  const input = JSON.stringify(names.map((name) => ({ name, code: programs[name], library: libraries[name] ?? null })));
  const { stdout, stderr } = spawnSync("dotnet", ["run", join(import.meta.dirname, "run-csharp.cs")], { input, encoding: "utf8", timeout: 170_000 });
  const line = stdout?.split("\n").find((text) => text.startsWith("RESULT"));
  if (!line) {
    throw new Error(`The C# compiler did not run:\n${stdout}\n${stderr}`);
  }
  const results = JSON.parse(line.slice("RESULT".length)) as (CSharpResult & { name: string })[];
  // .NET writes 12:00 AM with a narrow space that nobody can see.
  const fresh = Object.fromEntries(results.map(({ name, errors, output }) =>
    [name, { code: fingerprintOf(name), errors, output: output.replaceAll("\u202f", " ") }]));
  writeFileSync(FILE, `${JSON.stringify(fresh, null, 2)}\n`);
  return fresh;
}
