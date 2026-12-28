// A folder on the screen, for Files and for the question where to save in Blotter.

import { type KeyboardEvent, type MouseEvent, type ReactNode, useEffect, useRef } from "react";
import { type DiskContents, foldersAbove, listFolder, nameOf, programFor } from "../../shared/disk.ts";
import { FileIcon, type FileKind } from "../icons.tsx";
import css from "./Files.module.css";

const KINDS: readonly (readonly [ending: RegExp, name: string])[] = [
  [/\.cs$/i, "C# code"],
  [/\.tsx?$/i, "TypeScript code"],
  [/\.sql$/i, "SQL"],
  [/\.(csproj|sln)$/i, "Project"],
  [/\.(txt|log)$/i, "Text"],
  [/\.md$/i, "Markdown text"],
];

export function kindOf(disk: DiskContents, path: string): { readonly icon: FileKind; readonly name: string } {
  const program = programFor(disk, path);
  if (program === "files") {
    return { icon: "folder", name: "Folder" };
  }
  if (program === null) {
    return { icon: "program", name: "Compiled program" };
  }
  return { icon: program === "studio" ? "code" : "note", name: KINDS.find(([ending]) => ending.test(path))?.[1] ?? "File" };
}

/** "Home › customer-lookup › src". Every part is a way back. */
export function Crumbs({ folder, onGo }: { readonly folder: string; readonly onGo: (folder: string) => void }) {
  return (
    <nav className={css.crumbs} aria-label="Folder">
      {["", ...foldersAbove(`${folder}/`)].filter((path, index) => index === 0 || path !== "").map((path) => (
        <button key={path} type="button" aria-current={path === folder} onClick={() => onGo(path)}>{path === "" ? "Home" : nameOf(path)}</button>
      ))}
    </nav>
  );
}

/** The name of a file or a folder that the player is changing. Escape leaves it as it was. */
export function NameField({ name, onDone }: { readonly name: string; readonly onDone: (name: string | null) => void }) {
  const field = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    field.current!.focus();
    const end = name.lastIndexOf(".");
    field.current!.setSelectionRange(0, end > 0 ? end : name.length);
  }, [name]);
  const finish = (next: string | null) => {
    if (!done.current) {
      done.current = true; // The field also loses the focus when it goes away.
      onDone(next);
    }
  };
  return (
    <input
      ref={field}
      aria-label="New name"
      defaultValue={name}
      spellCheck={false}
      autoComplete="off"
      onBlur={(event) => finish(event.target.value.trim())}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter" || event.key === "Escape") {
          event.preventDefault(); // The next field gets the focus, and Enter there means something else.
          finish(event.key === "Enter" ? event.currentTarget.value.trim() : null);
        }
      }}
    />
  );
}

interface Props {
  readonly disk: DiskContents;
  readonly folder: string;
  readonly selected: string | null;
  /** The entry whose name the player is changing. */
  readonly renaming?: string | null;
  readonly empty: ReactNode;
  readonly onSelect: (path: string) => void;
  readonly onOpen: (path: string) => void;
  readonly onRenamed?: (path: string, name: string | null) => void;
  readonly onKeyDown?: (event: KeyboardEvent, path: string) => void;
  readonly onContextMenu?: (event: MouseEvent, path: string) => void;
}

export function FolderList({ disk, folder, selected, renaming = null, empty, onSelect, onOpen, onRenamed, onKeyDown, onContextMenu }: Props) {
  const { folders, files } = listFolder(disk, folder);
  return (
    <ul className={css.list} aria-label={folder === "" ? "Home" : nameOf(folder)}>
      {[...folders, ...files].map((path) => {
        const { icon, name } = kindOf(disk, path);
        const text = disk.files[path];
        return (
          <li key={path}>
            {path === renaming
              ? <span className={css.entry}><FileIcon kind={icon} size={20} /><NameField name={nameOf(path)} onDone={(next) => onRenamed?.(path, next)} /></span>
              : (
                <button
                  type="button"
                  className={css.entry}
                  aria-label={nameOf(path)}
                  aria-pressed={path === selected}
                  onClick={() => onSelect(path)}
                  onDoubleClick={() => onOpen(path)}
                  onContextMenu={(event) => onContextMenu?.(event, path)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault(); // Otherwise the button takes it as a click.
                      onOpen(path);
                    } else {
                      onKeyDown?.(event, path);
                    }
                  }}
                >
                  <FileIcon kind={icon} size={20} />
                  <span className={css.name}>{nameOf(path)}</span>
                  <span>{name}</span>
                  <span className={css.size}>{typeof text === "string" && (text.length < 1000 ? `${text.length} bytes` : `${Math.ceil(text.length / 1000)} KB`)}</span>
                </button>
              )}
          </li>
        );
      })}
      {folders.length + files.length === 0 && <li className={css.empty}>{empty}</li>}
    </ul>
  );
}
