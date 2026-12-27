// What the bank's .sln and .csproj files say, for building only a part of the code. The compiler reads the same files
// in Solution.cs, and always compiles all of them.

import type { SourceFiles } from "../shared/computer.ts";
import { folderOf } from "./paths.ts";
import { fingerprint } from "./state.ts";

export interface Project {
  /** "src/CustomerLookup.Data/CustomerLookup.Data.csproj" */
  readonly path: string;
  readonly folder: string;
  readonly name: string;
  /** "CustomerLookup.Data.dll" */
  readonly output: string;
  /** Paths of the projects that this one uses. */
  readonly references: readonly string[];
}

/** "..\Core\Core.csproj" from the folder "src/Data" is "src/Core/Core.csproj". */
function combine(folder: string, path: string): string {
  const names = folder ? folder.split("/") : [];
  for (const name of path.split(/[\\/]/)) {
    if (name === "..") {
      names.pop();
    } else if (name !== "." && name !== "") {
      names.push(name);
    }
  }
  return names.join("/");
}

function readProject(path: string, text: string): Project {
  const folder = folderOf(path);
  const rules = text.replace(/<!--.*?-->/gs, "");
  const name = /<AssemblyName>\s*([\w.]+)\s*<\/AssemblyName>/.exec(rules)?.[1] ?? path.slice(folder.length).replace(/^\/|\.csproj$/g, "");
  const isProgram = /<OutputType>\s*\w*exe\s*<\/OutputType>/i.test(rules);
  return {
    path, folder, name, output: `${name}.${isProgram ? "exe" : "dll"}`,
    references: [...rules.matchAll(/<ProjectReference\s+Include="([^"]+)"/g)].map(([, reference]) => combine(folder, reference!)),
  };
}

/** Every project of the code. Each comes after the projects that it uses. */
export function projectsIn(files: SourceFiles): readonly Project[] {
  const all = Object.keys(files).filter((path) => path.endsWith(".csproj")).sort().map((path) => readProject(path, files[path]!));
  return withReferences(all, all.map(({ path }) => path));
}

/** These projects and all that they use, in the order in which they are built. */
export function withReferences(all: readonly Project[], paths: readonly string[]): readonly Project[] {
  const result: Project[] = [];
  const seen = new Set<string>();
  function add(path: string): void {
    const project = all.find((other) => other.path.toLowerCase() === path.toLowerCase());
    if (project && !seen.has(project.path)) {
      seen.add(project.path); // Two projects that use each other do not go on forever.
      project.references.forEach(add);
      result.push(project);
    }
  }
  paths.forEach(add);
  return result;
}

/** The projects that a solution lists. */
export const listedIn = (files: SourceFiles, solution: string): readonly string[] =>
  [...files[solution]!.matchAll(/^Project\([^)]*\)\s*=\s*"[^"]*",\s*"([^"]+\.csproj)"/gm)].map(([, path]) => combine(folderOf(solution), path!));

/** "Debug" and "Release", as the solution or the project names them. */
export function configurationsOf(files: SourceFiles, path: string): readonly string[] {
  const names = path.endsWith(".sln")
    ? [...files[path]!.matchAll(/^\s*([\w ]+)\|[\w ]+\s*=\s*\1\|/gm)].map(([, name]) => name!.trim())
    : [...files[path]!.matchAll(/'\$\(Configuration\)'\s*==\s*'(\w+)'/g)].map(([, name]) => name!);
  return [...new Set(names)];
}

/** Where a build puts a project: "src/CustomerLookup.Data/bin/Release/CustomerLookup.Data.dll". */
export const outputOf = ({ folder, output }: Project, configuration: string): string =>
  `${folder ? `${folder}/` : ""}bin/${configuration}/${output}`;

/** A text that changes when the project changes, or one that it uses. */
export function versionOf(files: SourceFiles, project: Project, all: readonly Project[]): string {
  const folders = withReferences(all, [project.path]).map(({ folder }) => folder);
  return fingerprint(Object.fromEntries(Object.entries(files).filter(([path]) => folders.some((folder) => path.startsWith(`${folder}/`)))));
}

/** The project that a file belongs to. The pages and the database scripts have none. */
export const projectOf = (all: readonly Project[], file: string): Project | undefined =>
  all.find(({ folder }) => file.startsWith(`${folder}/`));
