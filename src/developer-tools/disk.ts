// The player's files in one place (PC-8). The bank's code stays where it always was, in `files`, because Studio, Git and
// the compiler use it. What the player keeps outside of it is in `home`. This puts the two together.

import type { SourceFiles } from "../shared/computer.ts";
import { DESKTOP, type Disk, type DiskContents, DOCUMENTS, exists, foldersAbove, isFolder, isInside, nameOf, parentOf, pathIn, problemWithName, REPO_FOLDER } from "../shared/disk.ts";
import type { OwnData } from "../shared/parts.ts";
import type { DeveloperState } from "./state.ts";

/** The part of the state that is on the player's disk. */
export type DiskState = Pick<DeveloperState, "files" | "home" | "folders" | "outputs">;

/** The game saves the whole day after every change, so the disk has to end somewhere. In letters, without the bank's code. */
const DISK_SIZE = 1_000_000;
const MOST_FILES = 500;
export const DISK_FULL = "The disk is full.";
export const fitsOnDisk = (home: SourceFiles): boolean =>
  Object.keys(home).length <= MOST_FILES && Object.entries(home).reduce((size, [path, text]) => size + path.length + text.length, 0) <= DISK_SIZE;

const REPO = `${REPO_FOLDER}/`;
const mapPaths = <Value>(all: Readonly<Record<string, Value>>, to: (path: string) => string | null): Record<string, Value> =>
  Object.fromEntries(Object.entries(all).flatMap(([path, value]) => {
    const next = to(path);
    return next === null ? [] : [[next, value]];
  }));

export function contentsOf({ files: code, home = {}, folders = [DESKTOP, DOCUMENTS], outputs = {} }: DiskState): DiskContents {
  const inRepo = (path: string) => REPO + path;
  const files: DiskContents["files"] = { ...Object.fromEntries(Object.keys(outputs).map((path) => [inRepo(path), null])), ...home, ...mapPaths(code, inRepo) };
  return {
    files,
    folders: [...new Set([REPO_FOLDER, ...folders.flatMap((folder) => [...foldersAbove(folder), folder]), ...Object.keys(files).flatMap(foldersAbove)])].sort(),
  };
}

/** The other direction: what to save when everything on the disk looks like this. */
export function toState(files: DiskContents["files"], folders: readonly string[], { outputs = {} }: DiskState): Required<DiskState> {
  const texts = Object.fromEntries(Object.entries(files).filter((entry): entry is [string, string] => entry[1] !== null));
  const full = new Set(Object.keys(files).flatMap(foldersAbove));
  return {
    files: mapPaths(texts, (path) => path.startsWith(REPO) ? path.slice(REPO.length) : null),
    home: mapPaths(texts, (path) => path.startsWith(REPO) ? null : path),
    // The others exist because something is in them.
    folders: folders.filter((folder) => folder !== REPO_FOLDER && !full.has(folder)),
    outputs: Object.fromEntries(Object.entries(outputs).filter(([path]) => REPO + path in files)),
  };
}

export function createDisk(own: OwnData<DeveloperState>): Disk {
  let known: { readonly state: DiskState; readonly contents: DiskContents } | undefined;
  function contents(): DiskContents {
    const { files, home, folders, outputs } = own.getState();
    if (!known || known.state.files !== files || known.state.home !== home || known.state.folders !== folders || known.state.outputs !== outputs) {
      const state = { files, home, folders, outputs };
      known = { state, contents: contentsOf(state) };
    }
    return known.contents;
  }

  function save(files: DiskContents["files"], folders: readonly string[], studio: Partial<DeveloperState["studio"]> = {}): string | null {
    const before = own.getState();
    const next = toState(files, folders, before);
    if (!fitsOnDisk(next.home)) {
      return DISK_FULL;
    }
    const isSame = (one: SourceFiles, other: SourceFiles) => Object.keys({ ...one, ...other }).every((path) => one[path] === other[path]);
    // The compiler starts again when the code changes, so a note must not look like a change of the code.
    own.setState({ ...before, ...next, files: isSame(before.files, next.files) ? before.files : next.files, studio: { ...before.studio, ...studio } });
    return null;
  }

  const taken = (path: string) => isFolder(contents(), path) ? `There is already a folder called ${nameOf(path)}.` : `There is already a file called ${nameOf(path)}.`;

  return {
    contents,
    subscribe: own.subscribe,

    write(path, text) {
      const disk = contents();
      const problem = problemWithName(nameOf(path));
      if (problem) {
        return problem;
      }
      if (!isFolder(disk, parentOf(path))) {
        return `The folder ${parentOf(path)} is gone.`;
      }
      if (isFolder(disk, path) || disk.files[path] === null) {
        return taken(path);
      }
      return save({ ...disk.files, [path]: text }, disk.folders);
    },

    makeFolder(path) {
      const disk = contents();
      return problemWithName(nameOf(path)) ?? (exists(disk, path) ? taken(path) : save(disk.files, [...disk.folders, path]));
    },

    rename(path, name) {
      const disk = contents();
      const next = pathIn(parentOf(path), name);
      if (next === path) {
        return null;
      }
      if (path === REPO_FOLDER) {
        return "The bank's code has to stay where Studio and Git look for it.";
      }
      const problem = problemWithName(name) ?? (exists(disk, next) ? taken(next) : null);
      if (problem) {
        return problem;
      }
      const move = (old: string) => isInside(old, path) ? next + old.slice(path.length) : old;
      const { tabs, active } = own.getState().studio;
      const moveTab = (tab: string) => move(REPO + tab).slice(REPO.length);
      // A build belongs to the folder where it was made. After a new build it is in the new one.
      const files = mapPaths(disk.files, (old) => disk.files[old] === null && isInside(old, path) ? null : move(old));
      return save(files, disk.folders.map(move), { tabs: tabs.map(moveTab), active: active && moveTab(active) });
    },

    remove(path) {
      const disk = contents();
      if (path === REPO_FOLDER || path === "") {
        return "The bank's code has to stay on this computer. IT was very clear about that.";
      }
      const files = mapPaths(disk.files, (old) => isInside(old, path) ? null : old);
      return save(files, disk.folders.filter((folder) => !isInside(folder, path)));
    },
  };
}
