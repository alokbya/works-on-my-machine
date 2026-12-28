// Asks where to save a file, or which one to open. It covers the window that asks.

import { type FormEvent, useEffect, useRef, useState } from "react";
import { DOCUMENTS, exists, isFolder, nameOf, nearestFolder, parentOf, pathIn } from "../../shared/disk.ts";
import { useDisk } from "../../shared/hooks.ts";
import css from "./Files.module.css";
import { Crumbs, FolderList } from "./FolderView.tsx";
import { freeName } from "./names.ts";

interface Props {
  readonly action: "Open" | "Save";
  /** The file that the player probably means. Its folder is the first one on the screen. */
  readonly suggestion: string;
  /** The file that the player already works on. Saving there replaces nothing that the player has not seen. */
  readonly own: string | null;
  /** Gives back why it did not work, or null. */
  readonly onPick: (path: string) => string | null;
  readonly onCancel: () => void;
}

export const inDocuments = (name: string): string => pathIn(DOCUMENTS, name);

export function FilePicker({ action, suggestion, own, onPick, onCancel }: Props) {
  const [contents, disk] = useDisk();
  const [folder, setFolder] = useState(parentOf(suggestion));
  const [name, setName] = useState(action === "Save" ? nameOf(suggestion) : "");
  const [renaming, setRenaming] = useState<string | null>(null);
  /** The file that would be replaced. */
  const [doubtful, setDoubtful] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const here = nearestFolder(contents, folder);
  useEffect(() => {
    field.current!.focus();
    field.current!.select();
  }, []);

  const go = (next: string) => {
    setFolder(next);
    setDoubtful(null);
    setProblem(null);
  };
  const pick = (path: string) => {
    setDoubtful(null);
    setProblem(onPick(path));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = name.trim();
    const path = pathIn(here, action === "Save" && typed && !typed.includes(".") ? `${typed}.txt` : typed);
    if (typed && isFolder(contents, path)) {
      go(path);
      setName("");
    } else if (action === "Open" && !exists(contents, path)) {
      setProblem(typed ? `There is no ${typed} in this folder.` : "Choose a file first.");
    } else if (action === "Save" && Object.hasOwn(contents.files, path) && path !== own) {
      setProblem(null);
      setDoubtful(path);
    } else {
      pick(path);
    }
  };
  const makeFolder = () => {
    const path = pathIn(here, freeName(contents, here, "New folder"));
    const trouble = disk.makeFolder(path);
    setProblem(trouble);
    setRenaming(trouble ? null : path);
  };

  return (
    <div
      className={css.picker}
      role="dialog"
      aria-label={action === "Save" ? "Save as" : "Open a file"}
      onKeyDown={(event) => event.key === "Escape" && onCancel()}
    >
      <h3>{action === "Save" ? "Save as" : "Open a file"}</h3>
      <Crumbs folder={here} onGo={go} />
      <FolderList
        disk={contents}
        folder={here}
        selected={pathIn(here, name)}
        renaming={renaming}
        empty="This folder is empty."
        onSelect={(path) => {
          setDoubtful(null);
          setProblem(null);
          if (!isFolder(contents, path)) {
            setName(nameOf(path));
          }
        }}
        onOpen={(path) => isFolder(contents, path) ? go(path) : action === "Open" ? pick(path) : setName(nameOf(path))}
        onRenamed={(path, next) => {
          setRenaming(null);
          const trouble = next === null ? null : disk.rename(path, next);
          setProblem(trouble);
          if (!trouble) {
            setFolder(pathIn(parentOf(path), next ?? nameOf(path)));
          }
          field.current!.focus();
        }}
      />
      {doubtful !== null && (
        <div className={css.question} role="alert">
          <span>There is already a {nameOf(doubtful)}. Replace it?</span>
          <button type="button" onClick={() => pick(doubtful)}>Replace</button>
          <button type="button" onClick={() => setDoubtful(null)}>Keep it</button>
        </div>
      )}
      {problem && <p className={css.problem} role="alert">{problem}</p>}
      <form className={css.answer} onSubmit={submit}>
        <label>Name <input ref={field} value={name} spellCheck={false} autoComplete="off" onChange={(event) => { setName(event.target.value); setDoubtful(null); }} /></label>
        {action === "Save" && <button type="button" onClick={makeFolder}>New folder</button>}
        <button type="submit">{action}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </form>
    </div>
  );
}
