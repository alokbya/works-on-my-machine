// Files: everything in the home folder of the player's computer (PC-8). It opens each file in the program for it.

import { useState } from "react";
import { DESKTOP, DOCUMENTS, exists, isFolder, isInside, nameOf, nearestFolder, parentOf, pathIn, REPO_FOLDER } from "../../shared/disk.ts";
import { useDisk, useGame, useOwnData } from "../../shared/hooks.ts";
import { newSheets, moveFiles } from "../blotter/sheets.ts";
import { FileIcon } from "../icons.tsx";
import type { ComputerState } from "../state.ts";
import css from "./Files.module.css";
import { Crumbs, FolderList } from "./FolderView.tsx";
import { freeName } from "./names.ts";

const PLACES = [
  { name: "Home", path: "" },
  { name: "Desktop", path: DESKTOP },
  { name: "Documents", path: DOCUMENTS },
  { name: REPO_FOLDER, path: REPO_FOLDER },
];

export function Files() {
  const game = useGame();
  const [contents, disk] = useDisk();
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
    const path = pathIn(folder, freeName(contents, folder, "New folder"));
    const trouble = disk.makeFolder(path);
    select(path);
    setProblem(trouble);
    setRenaming(trouble ? null : path);
  };
  const rename = (path: string, name: string | null) => {
    setRenaming(null);
    const next = pathIn(parentOf(path), name ?? nameOf(path));
    const trouble = name === null ? null : disk.rename(path, name);
    select(trouble ? path : next);
    setProblem(trouble);
    const { blotter = newSheets, ...state } = own.getState();
    if (!trouble) {
      own.setState({ ...state, blotter: moveFiles(blotter, path, next) });
    }
  };
  const remove = (path: string) => {
    const trouble = disk.remove(path);
    select(trouble ? path : null);
    setProblem(trouble);
  };

  const inside = asked === null || !isFolder(contents, asked) ? 0 : Object.keys(contents.files).filter((path) => isInside(path, asked)).length;
  return (
    <div className={css.files}>
      <nav className={css.places} aria-label="Places">
        {PLACES.filter(({ path }) => isFolder(contents, path)).map(({ name, path }) => (
          <button key={path} type="button" aria-current={path === folder} onClick={() => go(path)}><FileIcon kind="folder" size={18} />{name}</button>
        ))}
      </nav>
      <div className={css.main}>
        <Crumbs folder={folder} onGo={go} />
        <div className={css.tools} role="toolbar" aria-label="Files">
          <button type="button" disabled={selected === null} onClick={() => open(selected!)}>Open</button>
          <button type="button" onClick={makeFolder}>New folder</button>
          <button type="button" disabled={selected === null} onClick={() => setRenaming(selected)}>Rename</button>
          <button type="button" disabled={selected === null} onClick={() => { setProblem(null); setDoubtful(selected); }}>Delete</button>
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
              select(path);
              setDoubtful(path);
            } else if (event.key === "F2") {
              select(path);
              setRenaming(path);
            }
          }}
        />
        {/* Below the list: above it, the entries would move between the two clicks of a double click. */}
        {asked !== null && (
          <div className={css.question} role="alert">
            <span>
              Delete {nameOf(asked)}{inside > 0 && ` and ${inside === 1 ? "the file" : `the ${inside} files`} in it`}?{" "}
              {isInside(asked, REPO_FOLDER) ? "Git only has what you committed." : "Nobody has a copy. There is no trash can on this computer. IT has asked for one."}
            </span>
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
