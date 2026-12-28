// What a right-click offers in the Git panel (PC-10): on a changed file, and on a commit in the history.

import type { MouseEvent } from "react";
import { copyText } from "../../shared/clipboard.ts";
import { type MenuItem, useContextMenu } from "../../shared/context-menu.ts";
import { useTools } from "../tools.ts";

export interface GitMenus {
  readonly change: (event: MouseEvent, path: string) => void;
  readonly commit: (event: MouseEvent, id: string, message: string) => void;
}

/** `fileItems`: what a right-click on a file offers everywhere in Studio. */
export function useGitMenus(fileItems: (path: string) => readonly MenuItem[]): GitMenus {
  const menu = useContextMenu();
  const [, tools] = useTools();
  return {
    change: (event, path) => menu.open(event, [
      { label: "Show the changes", run: () => tools.updateStudio({ compared: path, merging: null }) }, ...fileItems(path),
    ]),
    commit: (event, id, message) => menu.open(event, [
      { label: "Copy the commit number", run: () => void copyText(id) },
      { label: "Copy the message", run: () => void copyText(message.trimEnd()) },
    ]),
  };
}
