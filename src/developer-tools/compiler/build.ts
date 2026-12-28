// Builds the C# compiler into public/compiler, from where Vite serves and copies it without changes.
//   node src/developer-tools/compiler/build.ts
//
// `npm run dev`, `npm run build` and `npm run check` run this first. It takes most of a minute, so it only does something
// when a file in this folder has changed since the last build.

import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

const NEEDED_SDK = 10;
const here = import.meta.dirname;
const target = resolve(here, "../../../public/compiler");
const stamp = join(target, "built-from.txt");
const projects = ["host", "bank-support", "packages"];

function fingerprint(): string {
  const hash = createHash("sha256").update(readFileSync(import.meta.filename));
  for (const project of projects) {
    const names = readdirSync(join(here, project), { encoding: "utf8", recursive: true }).map((name) => name.replaceAll("\\", "/"));
    for (const name of names.filter((file) => /\.(cs|csproj|props)$/.test(file)).sort()) {
      hash.update(name).update(readFileSync(join(here, project, name), "utf8").replaceAll("\r\n", "\n"));
    }
  }
  return hash.digest("hex");
}

/** Why this computer cannot build the compiler, or null. */
function missingSdk(): string | null {
  // Lists every installed version. Without an SDK, or without .NET at all, the list is empty.
  const { stdout } = spawnSync("dotnet", ["--list-sdks"], { encoding: "utf8" });
  const versions = [...(stdout ?? "").matchAll(/^(\d+)\.\S+/gm)];
  if (versions.some(([, major]) => Number(major) === NEEDED_SDK)) {
    return null;
  }
  const found = versions.length > 0 ? `This computer has only ${versions.map(([version]) => version).join(", ")}.` : "It is not installed on this computer.";
  return `
The .NET ${NEEDED_SDK} SDK is missing. ${found}

Works on My Machine compiles C# in the browser, and the .NET SDK builds the compiler for that, once.
  1. Install the .NET ${NEEDED_SDK} SDK: https://dotnet.microsoft.com/download/dotnet/${NEEDED_SDK}.0
  2. Open a new terminal, and run the same command again.
`;
}

function build(): void {
  // The .NET build fails when a path passes 260 characters on Windows, and some checkouts are in long folders.
  // So it runs on a copy of the C# files, in a short folder that is unique to this checkout.
  const work = join(tmpdir(), `womm-${createHash("sha256").update(here).digest("hex").slice(0, 8)}`);
  const sources = join(work, "sources");
  const artifacts = join(work, "build");
  rmSync(sources, { recursive: true, force: true });
  // .NET leaves files from earlier builds in its output folder, and they would become part of the website.
  rmSync(join(artifacts, "publish"), { recursive: true, force: true });
  for (const project of projects) {
    cpSync(join(here, project), join(sources, project), { recursive: true });
  }
  execFileSync(
    "dotnet",
    ["publish", join(sources, "host", "Compiler.csproj"), "-c", "Release", "-v", "minimal", "--nologo", "--artifacts-path", artifacts],
    { stdio: "inherit" },
  );
  rmSync(target, { recursive: true, force: true });
  cpSync(join(artifacts, "publish", "Compiler", "release", "wwwroot", "_framework"), target, {
    recursive: true,
    // English only: the game always runs .NET with the en-US culture, so it never uses the other two culture files.
    filter: (path) => !/icudt_(CJK|no_CJK)|\.(map|d\.ts)$/.test(basename(path)),
  });
}

const wanted = fingerprint();
if (!existsSync(stamp) || readFileSync(stamp, "utf8") !== wanted) {
  const problem = missingSdk();
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
  console.log("Building the C# compiler. This happens once, and takes about a minute.");
  build();
  writeFileSync(stamp, wanted);
}
