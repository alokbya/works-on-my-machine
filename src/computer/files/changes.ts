// What Files and the desktop do with the player's files. Each change gives back null, or in plain words why it is not possible.

import { type DiskContents, isFolder, isInside, nameOf, parentOf, pathIn, REPO_FOLDER } from "../../shared/disk.ts";
import { useDisk, useOwnData } from "../../shared/hooks.ts";
import { moveFiles, newSheets } from "../blotter/sheets.ts";
import type { ComputerState } from "../state.ts";
import { freeName } from "./names.ts";

export interface FileChanges {
  makeFolder(folder: string): { readonly path: string; readonly trouble: string | null };
  rename(path: string, name: string): string | null;
  remove(path: string): string | null;
}

export function useFileChanges(): FileChanges {
  const [, disk] = useDisk();
  const [, own] = useOwnData<ComputerState>("computer");
  return {
    makeFolder(folder) {
      const path = pathIn(folder, freeName(disk.contents(), folder, "New folder"));
      return { path, trouble: disk.makeFolder(path) };
    },
    rename(path, name) {
      const trouble = disk.rename(path, name);
      if (!trouble) {
        const { blotter = newSheets, ...state } = own.getState();
        own.setState({ ...state, blotter: moveFiles(blotter, path, pathIn(parentOf(path), name)) });
      }
      return trouble;
    },
    remove: (path) => disk.remove(path),
  };
}

export function deletionQuestion(contents: DiskContents, path: string): string {
  const inside = isFolder(contents, path) ? Object.keys(contents.files).filter((file) => isInside(file, path)).length : 0;
  const what = `${nameOf(path)}${inside > 0 ? ` and ${inside === 1 ? "the file" : `the ${inside} files`} in it` : ""}`;
  return `Delete ${what}? ${isInside(path, REPO_FOLDER)
    ? "Git only has what you committed."
    : "Nobody has a copy. There is no trash can on this computer. IT has asked for one."}`;
}
