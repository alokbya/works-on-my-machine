// Rules about the project itself: who may import what, and what CREDITS.md lists.

import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";
import { PART_IDS } from "../src/shared/parts.ts";
import { projectFolder, readFolder } from "./files.ts";

// A folder's own tests and browser check may use the real game and the helpers in checks/.
const sources = Object.entries(readFolder("src")).filter(([path]) => /\.tsx?$/.test(path) && !/\.test\.tsx?$|\/browser-check\.ts$/.test(path));

/** The folders of src/ that a file imports from, other than its own. */
function importedFolders(path: string, text: string): string[] {
  return ts.preProcessFile(text).importedFiles
    .filter(({ fileName }) => fileName.startsWith("."))
    .map(({ fileName }) => posix.join(posix.dirname(path), fileName).split("/")[0]!)
    .filter((folder) => folder !== path.split("/")[0]);
}

it("lets each part import only from its own folder and from shared/", () => {
  const wrong = sources
    .filter(([path]) => (PART_IDS as readonly string[]).includes(path.split("/")[0]!))
    .flatMap(([path, text]) => importedFolders(path, text).filter((folder) => folder !== "shared").map((folder) => `${path} imports ${folder}/`));
  expect(wrong).toEqual([]);
});

it("keeps shared/ free of every other folder", () => {
  const wrong = sources.filter(([path]) => path.startsWith("shared/")).flatMap(([path, text]) => importedFolders(path, text).map((folder) => `${path} imports ${folder}/`));
  expect(wrong).toEqual([]);
});

it("gives every part a written interface", () => {
  const files = readFolder("src");
  for (const id of PART_IDS) {
    const readme = files[`${id}/README.md`] ?? "";
    for (const heading of ["Owner", "Receives", "Provides", "May not touch"]) {
      expect(readme, `src/${id}/README.md needs "${heading}"`).toContain(heading);
    }
  }
});

it("lists every package with its license in CREDITS.md (rule 5 in section 10)", () => {
  const credits = readFileSync(join(projectFolder, "CREDITS.md"), "utf8").split("\n");
  const { dependencies, devDependencies } = JSON.parse(readFileSync(join(projectFolder, "package.json"), "utf8")) as Record<string, Record<string, string>>;
  for (const name of Object.keys({ ...dependencies, ...devDependencies })) {
    const { license } = JSON.parse(readFileSync(join(projectFolder, "node_modules", name, "package.json"), "utf8")) as { license?: string };
    // @react-three/rapier does not state its license here. Its source code does, and CREDITS.md names it.
    const listed = credits.some((line) => line.includes(`[${name}]`) && line.includes(license ?? "MIT"));
    expect(listed, `CREDITS.md does not list ${name} (${license})`).toBe(true);
  }
});
