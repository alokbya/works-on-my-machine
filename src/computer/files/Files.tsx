// Files: everything in the home folder of the player's computer (PC-8). It opens each file in the program for it.

import { useState } from "react";
import { copyText } from "../../shared/clipboard.ts";
import { type MenuEntry, useContextMenu } from "../../shared/context-menu.ts";
import { DESKTOP, DOCUMENTS, exists, isFolder, nearestFolder, parentOf, pathIn, REPO_FOLDER } from "../../shared/disk.ts";
import { useDisk, useGame, useOwnData } from "../../shared/hooks.ts";
import { FileIcon } from "../icons.tsx";
import type { ComputerState } from "../state.ts";
import { deletionQuestion, useFileChanges } from "./changes.ts";
import css from "./Files.module.css";
import { Crumbs, FolderList } from "./FolderView.tsx";

const PLACES = [
  { name: "Home", path: "" },
  { name: "Desktop", path: DESKTOP },
  { name: "Documents", path: DOCUMENTS },
  { name: REPO_FOLDER, path: REPO_FOLDER },
];

export function Files() {
  const game = useGame();
  const [contents] = useDisk();
  const changes = useFileChanges();
  const menu = useContextMenu();
  const [{ folder: wanted = "" }, own] = useOwnData<ComputerState>("computer");
  const folder = nearestFolder(contents, wanted);
  const [chosen, setSelected] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [doubtful, setDoubtful] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Rash can remove or move anything at any time.
  const selected = chosen !== null && parentOf(chosen) === folder && exists(contents, chosen) ? chosen : null;
  const asked = doubtful === selected ? doubtful : null;

  const select = (path: string | null) => {
    setSelected(path);
    setDoubtful(null);
    setProblem(null);
  };
  const go = (path: string) => {
    select(null);
    own.setState({ ...own.getState(), folder: path });
  };
  const open = (path: string) => isFolder(contents, path) ? go(path) : game.send({ type: "disk/opened", path });

  const makeFolder = () => {
    const { path, trouble } = changes.makeFolder(folder);
    select(path);
    setProblem(trouble);
    setRenaming(trouble ? null : path);
  };
  const rename = (path: string, name: string | null) => {
    setRenaming(null);
    const trouble = name === null ? null : changes.rename(path, name);
    select(trouble || name === null ? path : pathIn(parentOf(path), name));
    setProblem(trouble);
  };
  const remove = (path: string) => {
    const trouble = changes.remove(path);
    select(trouble ? path : null);
    setProblem(trouble);
  };

  const startRenaming = (path: string) => {
    select(path);
    setRenaming(path);
  };
  const askToRemove = (path: string) => {
    select(path);
    setDoubtful(path);
  };
  const openInRash = (path: string): MenuEntry => ({ label: "Open in Rash", run: () => game.send({ type: "disk/opened", path, inRash: true }) });
  const copyPath = (path: string): MenuEntry => ({ label: "Copy the path", run: () => void copyText(`~${path && `/${path}`}`) });
  return (
    <div className={css.files}>
      <nav className={css.places} aria-label="Places">
        {PLACES.filter(({ path }) => isFolder(contents, path)).map(({ name, path }) => (
          <button
            key={path}
            type="button"
            aria-current={path === folder}
            onClick={() => go(path)}
            onContextMenu={(event) => menu.open(event, [{ label: "Open", run: () => go(path) }, openInRash(path), copyPath(path)])}
          >
            <FileIcon kind="folder" size={18} />{name}
          </button>
        ))}
      </nav>
      <div className={css.main} onContextMenu={(event) => menu.open(event, [{ label: "New folder", run: makeFolder }, openInRash(folder), copyPath(folder)])}>
        <Crumbs folder={folder} onGo={go} />
        <div className={css.tools} role="toolbar" aria-label="Files">
          <button type="button" disabled={selected === null} onClick={() => open(selected!)}>Open</button>
          <button type="button" onClick={makeFolder}>New folder</button>
          <button type="button" disabled={selected === null} onClick={() => setRenaming(selected)}>Rename</button>
          <button type="button" disabled={selected === null} onClick={() => askToRemove(selected!)}>Delete</button>
        </div>
        <FolderList
          disk={contents}
          folder={folder}
          selected={selected}
          renaming={renaming}
          empty="This folder is empty."
          onSelect={select}
          onOpen={open}
          onRenamed={rename}
          onKeyDown={(event, path) => {
            if (event.key === "Delete") {
              askToRemove(path);
            } else if (event.key === "F2") {
              startRenaming(path);
            }
          }}
          onContextMenu={(event, path) => {
            select(path);
            menu.open(event, [
              { label: "Open", keys: "Enter", run: () => open(path) },
              isFolder(contents, path) && openInRash(path),
              copyPath(path),
              "line",
              { label: "Rename", keys: "F2", run: () => startRenaming(path) },
              { label: "Delete", keys: "Del", run: () => askToRemove(path) },
            ]);
          }}
        />
        {/* Below the list: above it, the entries would move between the two clicks of a double click. */}
        {asked !== null && (
          <div className={css.question} role="alert">
            <span>{deletionQuestion(contents, asked)}</span>
            <button type="button" onClick={() => remove(asked)}>Delete</button>
            <button type="button" onClick={() => setDoubtful(null)}>Keep</button>
          </div>
        )}
        {problem && <p className={css.problem} role="alert">{problem}</p>}
        <footer className={css.footer}>~{folder && `/${folder}`}</footer>
      </div>
    </div>
  );
}
