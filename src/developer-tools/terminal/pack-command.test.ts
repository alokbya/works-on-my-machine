import { expect, test } from "vitest";
import type { Game } from "../../shared/parts.ts";
import { PACKAGES, usedPackages, withVersion } from "../packages.ts";
import { type DeveloperState, newDeveloperState } from "../state.ts";
import { createShell, type ShellTools } from "./shell.ts";

const RUNGS = PACKAGES.find(({ id }) => id === "Rungs")!;
const LIST = "src/Bank.Core/packages.config";
const PROJECT = "src/Bank.Core/Bank.Core.csproj";
const code = (listed: string, used = listed): Record<string, string> => ({
  [LIST]: `<packages>\n  <package id="Rungs" version="${listed}" targetFramework="net46" />\n  <package version="${listed}" id="Rungs.Extra" />\n</packages>\n`,
  [PROJECT]: `<Project>
  <Reference Include="Rungs, Version=${used}.0">
    <HintPath>..\\..\\packages\\Rungs.${used}\\lib\\net46\\Rungs.dll</HintPath>
  </Reference>
  <Reference Include="Rungs.Extra, Version=1.4.2.0" />
</Project>\n`,
  "src/Bank.Core/Money.cs": "// Rungs 1.4.2\n",
});

function openShell(files: Record<string, string>) {
  let state: DeveloperState = { ...newDeveloperState(), files, committed: files };
  const game = { getState: () => ({ player: { fullName: "Alex Doe" }, clock: { day: "tuesday", minutes: 9 * 60 } }) } as unknown as Game;
  const shell = createShell(game, { whenReady: async () => {} } as unknown as ShellTools, () => state, (change) => { state = { ...state, ...change }; });
  return { files: () => state.files, run: (line: string) => shell.run(line) };
}

test("an update changes the version in every place of a project, and nothing else", async () => {
  const { files, run } = openShell(code("1.4.2"));
  expect(await run("pack update Rungs")).toEqual({
    text: `Rungs 1.4.2 -> 2.1.0\n  changed  ${PROJECT}\n  changed  ${LIST}\nRelease notes: rungs.example/releases\n`, exitCode: 0,
  });
  const expected = code("2.1.0");
  expect(files()).toEqual({
    ...expected, "src/Bank.Core/Money.cs": "// Rungs 1.4.2\n",
    [LIST]: expected[LIST]!.replace('version="2.1.0" id="Rungs.Extra"', 'version="1.4.2" id="Rungs.Extra"'), // Only its name is similar.
  });
  expect((await run("pack update rungs")).text).toBe("Rungs is already at 2.1.0, and nothing is newer.\n");
  expect((await run("cd src/Bank.Core && pack update Rungs 1.4.2 && grep -c 1.4.2 Bank.Core.csproj")).text).toMatch(/^Rungs 2\.1\.0 -> 1\.4\.2\n[^]*\n3\n$/);
  expect(files()).toEqual(code("1.4.2"));
});

test("an update repairs files that name two versions", () => {
  expect(withVersion(code("2.1.0", "1.4.2"), RUNGS, "2.1.0")).toEqual({ [PROJECT]: code("2.1.0")[PROJECT] });
  expect(withVersion(code("2.1.0"), RUNGS, "2.1.0")).toEqual({});
});

test("list and show say what there is", async () => {
  const { run } = openShell(code("1.4.2"));
  expect((await run("pack list")).text).toBe("PACKAGE  VERSION  NEWEST  USED BY\nRungs    1.4.2    2.1.0   Bank.Core\n");
  expect((await run("pack show Rungs")).text).toMatch(/ {2}2\.1\.0 {2}Oct 6, 2015\n {2}1\.4\.2 {2}Mar 11, 2013 {2}\(this solution\)\n/);
  expect(usedPackages({})).toEqual([]);
  expect((await openShell({ "README.md": "" }).run("pack list")).text).toBe("This solution uses no packages.\n");
});

test.each([
  ["pack upgrade", 'pack: "upgrade" is not a pack command. "pack help" has all of them.'],
  ["pack update", 'pack: update which package? "pack list" has their names.'],
  ["pack update Ladders", 'pack: Packhouse has no package Ladders, and neither has the bank. "pack list" has the names of yours.'],
  ["pack update Rungs 2", "pack: Rungs has no version 2. It has 1.4.2 and 2.1.0."],
  ["pack update ThirdPrairie.Framework", "pack: no packages.config of this solution lists ThirdPrairie.Framework"],
  ["pack show Rungs 2.1.0", 'pack: that is one word too many. "pack help" shows how it goes.'],
  ["cd .. && pack list", "pack: there is no solution in this folder"],
])("%s says what is wrong", async (line, message) => {
  const { files, run } = openShell(code("1.4.2"));
  expect(await run(line)).toEqual({ text: `${message}\n`, exitCode: 1 });
  expect(files()).toEqual(code("1.4.2"));
});
