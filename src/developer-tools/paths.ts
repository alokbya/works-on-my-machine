// The names, folders and texts of the bank's files, for the list of files and the search in Studio.

import type { SourceFiles } from "../shared/computer.ts";

/** "AccountRow.cs" for "src/CustomerLookup.Server/Models/AccountRow.cs". */
export const fileName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/** The folder of a file, or "" at the top. */
export const folderOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf("/")));

/** "src" and "src/Server" for "src/Server/Program.cs": every folder that has to be open before the file can be seen. */
export function foldersAbove(path: string): string[] {
  const names = path.split("/").slice(0, -1);
  return names.map((_name, index) => names.slice(0, index + 1).join("/"));
}

export interface Folder {
  /** "" for the folder that holds everything. */
  readonly path: string;
  readonly folders: readonly Folder[];
  /** Paths of the files directly in this folder. */
  readonly files: readonly string[];
}

const byName = (one: string, other: string) => fileName(one).localeCompare(fileName(other), "en");

export function treeOf(paths: readonly string[], path = ""): Folder {
  const inside = paths.filter((file) => path === "" || file.startsWith(`${path}/`));
  const depth = path === "" ? 0 : path.split("/").length;
  const folders = [...new Set(inside.flatMap((file) => foldersAbove(file)[depth] ?? []))].sort(byName);
  return { path, folders: folders.map((folder) => treeOf(inside, folder)), files: inside.filter((file) => folderOf(file) === path).sort(byName) };
}

export interface Match {
  readonly file: string;
  /** Both start at 1, as everywhere in Studio. */
  readonly line: number;
  readonly column: number;
  /** The line without the spaces at its start, in three pieces: before, the found text, and after. */
  readonly text: readonly [string, string, string];
}

export interface Found {
  /** Files with the text in their name. */
  readonly files: readonly string[];
  readonly matches: readonly Match[];
  /** Whether there are more matches than are listed. */
  readonly more: boolean;
}

const MOST_MATCHES = 200;

/** Finds a text in the names and in the lines of all files. Capital letters do not matter. */
export function search(files: SourceFiles, wanted: string): Found {
  const text = wanted.trim().toLowerCase();
  if (text === "") {
    return { files: [], matches: [], more: false };
  }
  const paths = Object.keys(files).sort((one, other) => one.localeCompare(other, "en"));
  const matches = paths.flatMap((file) => files[file]!.split("\n").flatMap((line, index): Match[] => {
    const at = line.toLowerCase().indexOf(text);
    return at < 0 ? [] : [{
      file, line: index + 1, column: at + 1,
      text: [line.slice(0, at).trimStart(), line.slice(at, at + text.length), line.slice(at + text.length)],
    }];
  }));
  return { files: paths.filter((path) => fileName(path).toLowerCase().includes(text)), matches: matches.slice(0, MOST_MATCHES), more: matches.length > MOST_MATCHES };
}
