// The packages of the bank's code: which ones it uses, and how another version gets into its files.
//
// As in 2015, two files name the version: packages.config says what is downloaded, and the .csproj file says which
// downloaded file the project uses. The compiler reads both (Packages.cs) and refuses a project in which they differ.

import type { SourceFiles } from "../shared/computer.ts";
import { fileName, folderOf } from "./paths.ts";

export interface PackageVersion {
  readonly version: string;
  readonly released: string;
}

/** A package that Packhouse offers, or the bank's own shelf. */
export interface OfferedPackage {
  readonly id: string;
  readonly by: string;
  readonly about: string;
  /** Oldest first. compiler/packages has the code of each version. */
  readonly versions: readonly PackageVersion[];
  /** Pages in the game's browser. The bank's own package has none. */
  readonly page: string | null;
  readonly releaseNotes: string | null;
}

export const PACKAGES: readonly OfferedPackage[] = [
  {
    id: "Rungs",
    by: "Odile Marchetti",
    about: "Finds the step that a number belongs to: prices, discounts, shoe sizes.",
    versions: [{ version: "1.4.2", released: "Mar 11, 2013" }, { version: "2.1.0", released: "Oct 6, 2015" }],
    page: "packhouse.example/packages/rungs",
    releaseNotes: "rungs.example/releases",
  },
  {
    id: "ThirdPrairie.Framework",
    by: "Third Prairie Savings Bank",
    about: "Web pages, database and tests. From the bank's own shelf.",
    versions: [{ version: "4.2.0", released: "Jan 12, 2015" }],
    page: null,
    releaseNotes: null,
  },
];

export interface UsedPackage {
  readonly offered: OfferedPackage;
  /** More than one when somebody changed only some of the projects. */
  readonly versions: readonly string[];
  /** Names of the projects, such as "CustomerLookup.Core". */
  readonly projects: readonly string[];
}

export const findPackage = (id: string): OfferedPackage | undefined => PACKAGES.find((offered) => offered.id.toLowerCase() === id.toLowerCase());

export const newestOf = ({ versions }: OfferedPackage): PackageVersion => versions.at(-1)!;

const LIST = "packages.config";
const isList = (path: string) => fileName(path) === LIST;
const escaped = (id: string) => id.replaceAll(".", "\\.");

/** `<package id="Rungs" version="1.4.2" />`, in three parts. */
const entryOf = (id: string) => new RegExp(`(<package\\s(?=[^>]*\\sid="${escaped(id)}"|id="${escaped(id)}")[^>]*?\\bversion=")([^"]*)(")`, "gi");
/** `Include="Rungs, Version=1.4.2.0"` */
const referenceTo = (id: string) => new RegExp(`(<Reference\\s+Include="${escaped(id)},[^"]*?\\bVersion=)([\\d.]+)`, "gi");
/** `..\..\packages\Rungs.1.4.2\lib` */
const folderFor = (id: string) => new RegExp(`(<HintPath>[^<]*[\\\\/]packages[\\\\/]${escaped(id)}\\.)(\\d+(?:\\.\\d+)+)(?=[\\\\/])`, "gi");

/** The packages in all projects, in the order of `PACKAGES`. */
export function usedPackages(files: SourceFiles): readonly UsedPackage[] {
  const lists = Object.keys(files).filter(isList).sort();
  return PACKAGES.flatMap((offered) => {
    const found = lists.flatMap((path) => [...files[path]!.matchAll(entryOf(offered.id))].map(([, , version]) => ({ path, version: version! })));
    const projects = found.map(({ path }) => fileName(folderOf(path)));
    return found.length > 0 ? [{ offered, versions: [...new Set(found.map(({ version }) => version))], projects }] : [];
  });
}

/** The files that change when every project that uses a package gets this version of it. It also repairs files that disagree. */
export function withVersion(files: SourceFiles, { id }: OfferedPackage, version: string): SourceFiles {
  const changed: Record<string, string> = {};
  for (const list of Object.keys(files).filter((path) => isList(path) && files[path]!.search(entryOf(id)) >= 0)) {
    changed[list] = files[list]!.replace(entryOf(id), (_, before: string, _old, after: string) => before + version + after);
    for (const project of Object.keys(files).filter((path) => path.endsWith(".csproj") && folderOf(path) === folderOf(list))) {
      changed[project] = files[project]!
        .replace(referenceTo(id), (_, before: string) => `${before}${version}.0`)
        .replace(folderFor(id), (_, before: string) => before + version);
    }
  }
  return Object.fromEntries(Object.entries(changed).filter(([path, text]) => files[path] !== text));
}
