// Builds everything into dist/, which is a plain static website.
//   node build.mjs             full build
//   node build.mjs --web-only  copies the page again without running the .NET build

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compressFolder } from "./compress.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "dist");
const webOnly = process.argv.includes("--web-only");

if (!webOnly) {
  // The .NET build fails when a path passes 260 characters on Windows, and Claude's worktree folders are
  // long enough for that. So the build runs in a short folder that is unique to this checkout: it gets a copy
  // of the C# sources and all intermediate files.
  const checkout = createHash("sha256").update(here).digest("hex").slice(0, 8);
  const work = process.env.PROTOTYPE_ARTIFACTS ?? join(tmpdir(), `womm-${checkout}`);
  const artifacts = join(work, "build");

  // .NET leaves files from earlier builds in its output folder, and they would become part of the website.
  rmSync(join(artifacts, "publish"), { recursive: true, force: true });

  // Next to the output folder, not inside it: .NET ignores source files in its own output folder.
  const sources = join(work, "sources");
  rmSync(sources, { recursive: true, force: true });
  for (const project of ["compiler", "bank-support"]) {
    cpSync(join(here, project), join(sources, project), { recursive: true });
  }

  execFileSync(
    "dotnet",
    ["publish", join(sources, "compiler", "Compiler.csproj"), "-c", "Release", "-v", "minimal", "--nologo",
      "--artifacts-path", artifacts, ...process.argv.slice(2)],
    { stdio: "inherit" },
  );

  const framework = join(artifacts, "publish", "Compiler", "release", "wwwroot", "_framework");
  rmSync(join(dist, "compiler"), { recursive: true, force: true });
  // English only: the page always runs .NET with the en-US culture, so the other two culture files are never used.
  cpSync(framework, join(dist, "compiler"), {
    recursive: true,
    filter: (path) => !/icudt_(CJK|no_CJK)|\.(map|d\.ts)$/.test(basename(path)),
  });

  const sqlite = join(here, "node_modules", "@sqlite.org", "sqlite-wasm", "dist");
  mkdirSync(join(dist, "sqlite"), { recursive: true });
  for (const name of readdirSync(sqlite)) {
    if (/^(index\.mjs|sqlite3\.wasm|sqlite3-bundler-friendly.*\.mjs|sqlite3-worker1-promiser\.mjs)$/.test(name)) {
      cpSync(join(sqlite, name), join(dist, "sqlite", name));
    }
  }
}

cpSync(join(here, "web"), dist, { recursive: true });

await compressFolder(dist);
console.log(`Built ${dist}`);
