// The pack command of Rash: shows the packages of the bank's code, and takes another version of one.

import type { SourceFiles } from "../../shared/computer.ts";
import { findPackage, newestOf, type OfferedPackage, usedPackages, withVersion } from "../packages.ts";

export const PACK_COMMANDS: readonly string[] = ["list", "show", "update", "help"];

const HELP = `usage: pack <command>

  pack list                        The packages that this solution uses.
  pack show <package>              What a package is for, and its versions.
  pack update <package> [version]  Changes the version in every project that
                                   uses the package. Takes the newest one if you
                                   name none. An older one works too.

pack changes packages.config and the .csproj file next to it. It does not
change your code. That part is yours.
`;

interface Options {
  readonly files: () => SourceFiles;
  readonly write: (files: SourceFiles) => void;
}

interface Answer { readonly stdout: string; readonly stderr: string; readonly exitCode: number }
const say = (stdout: string): Answer => ({ stdout, stderr: "", exitCode: 0 });
const refuse = (message: string): Answer => ({ stdout: "", stderr: `pack: ${message}\n`, exitCode: 1 });

const inColumns = (rows: readonly (readonly string[])[]) => {
  const widths = rows[0]!.map((_, column) => Math.max(...rows.map((row) => row[column]!.length)));
  return rows.map((row) => row.map((cell, column) => cell.padEnd(widths[column]!)).join("  ").trimEnd()).join("\n");
};

export function createPackCommand({ files, write }: Options) {
  function list(): Answer {
    const used = usedPackages(files());
    return used.length === 0
      ? say("This solution uses no packages.\n")
      : say(`${inColumns([
        ["PACKAGE", "VERSION", "NEWEST", "USED BY"],
        ...used.map(({ offered, versions, projects }) => [offered.id, versions.join(" and "), newestOf(offered).version, projects.join(", ")]),
      ])}\n`);
  }

  function show({ id, by, about, versions, page, releaseNotes }: OfferedPackage): Answer {
    const used = usedPackages(files()).find(({ offered }) => offered.id === id);
    return say([
      `${id}, by ${by}`, about, "",
      ...versions.toReversed().map(({ version, released }) => `  ${version}  ${released}${used?.versions.includes(version) ? "  (this solution)" : ""}`), "",
      ...page ? [`Page:           ${page}`] : [],
      ...releaseNotes ? [`Release notes:  ${releaseNotes}`] : [],
    ].join("\n").trimEnd() + "\n");
  }

  function update(offered: OfferedPackage, wanted: string | undefined): Answer {
    const used = usedPackages(files()).find(({ offered: { id } }) => id === offered.id);
    if (!used) {
      return refuse(`no packages.config of this solution lists ${offered.id}`);
    }
    const version = wanted ?? newestOf(offered).version;
    if (!offered.versions.some((known) => known.version === version)) {
      return refuse(`${offered.id} has no version ${version}. It has ${offered.versions.map((known) => known.version).join(" and ")}.`);
    }
    const changed = withVersion(files(), offered, version);
    if (Object.keys(changed).length === 0) {
      return say(`${offered.id} is already at ${version}${version === newestOf(offered).version ? ", and nothing is newer" : ""}.\n`);
    }
    write({ ...files(), ...changed });
    return say([
      `${offered.id} ${used.versions.join(" and ")} -> ${version}`,
      ...Object.keys(changed).sort().map((path) => `  changed  ${path}`),
      ...offered.releaseNotes ? [`Release notes: ${offered.releaseNotes}`] : [],
    ].join("\n") + "\n");
  }

  /** `inRepo`: whether the player is in the folder of the bank's code. */
  return ([command = "help", name, version, ...more]: readonly string[], inRepo: boolean): Answer => {
    if (/^(--?h(elp)?|help)$/.test(command)) {
      return say(HELP);
    }
    if (!PACK_COMMANDS.includes(command)) {
      return refuse(`"${command}" is not a pack command. "pack help" has all of them.`);
    }
    if (!inRepo) {
      return refuse("there is no solution in this folder");
    }
    if (command === "list") {
      return list();
    }
    if (name === undefined) {
      return refuse(`${command} which package? "pack list" has their names.`);
    }
    const offered = findPackage(name);
    if (!offered) {
      return refuse(`Packhouse has no package ${name}, and neither has the bank. "pack list" has the names of yours.`);
    }
    return more.length > 0 || command === "show" && version !== undefined
      ? refuse(`that is one word too many. "pack help" shows how it goes.`)
      : command === "show" ? show(offered) : update(offered, version);
  };
}
