// Search in all of the bank's files, on the left side of Studio.

import { type MouseEvent, type RefObject, useMemo } from "react";
import { copyText } from "../../shared/clipboard.ts";
import type { SourceFiles } from "../../shared/computer.ts";
import { useContextMenu } from "../../shared/context-menu.ts";
import { fileName, folderOf, search } from "../paths.ts";
import type { Place } from "./Studio.tsx";
import styles from "./Studio.module.css";

interface Props {
  readonly files: SourceFiles;
  readonly text: string;
  readonly box: RefObject<HTMLInputElement | null>;
  readonly onText: (text: string) => void;
  readonly onOpen: (place: Pick<Place, "file"> & Partial<Place>) => void;
  readonly onFileMenu: (event: MouseEvent, path: string) => void;
}

export function SearchPanel({ files, text, box, onText, onOpen, onFileMenu }: Props) {
  const menu = useContextMenu();
  const { files: names, matches, more } = useMemo(() => search(files, text), [files, text]);
  const inFiles = [...new Set(matches.map(({ file }) => file))].map((path) => ({ path, found: matches.filter(({ file }) => file === path) }));
  return (
    <div className={styles.search}>
      <input ref={box} type="search" aria-label="Search in all files" placeholder="Search in all files" spellCheck={false} autoComplete="off" value={text} onChange={(event) => onText(event.target.value)} />
      <p role="status" className={styles.quiet}>
        {text.trim() === ""
          ? "Finds a word in the names and the lines of all files. Capital letters do not matter."
          : names.length + matches.length === 0
          ? "Nothing found. Either it is not there, or it has a more creative name."
          : `${more ? "More than " : ""}${matches.length} line${matches.length === 1 ? "" : "s"} in ${inFiles.length} file${inFiles.length === 1 ? "" : "s"}`}
      </p>
      {names.length > 0 && (
        <section aria-label="Files with this name">
          <h3>Files with this name</h3>
          {names.map((path) => (
            <button key={path} type="button" title={path} onClick={() => onOpen({ file: path })} onContextMenu={(event) => onFileMenu(event, path)}>{fileName(path)}</button>
          ))}
        </section>
      )}
      {inFiles.map(({ path, found }) => (
        <section key={path} aria-label={`Lines in ${path}`}>
          <h3 title={path}>{fileName(path)} <small>{folderOf(path)}</small></h3>
          {found.map(({ line, column, text: [before, match, after] }) => (
            <button
              key={line}
              type="button"
              title={before + match + after}
              onClick={() => onOpen({ file: path, line, column })}
              onContextMenu={(event) => menu.open(event, [
                { label: "Go to this line", run: () => onOpen({ file: path, line, column }) },
                { label: "Copy the line", run: () => void copyText(before + match + after) },
              ])}
            >
              <small>{line}</small>
              <code>{before.length > 24 ? `…${before.slice(-22)}` : before}<mark>{match}</mark>{after}</code>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}
