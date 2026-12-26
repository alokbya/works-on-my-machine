// The bank's files in their folders, on the left side of Studio.

import { useEffect, useMemo, useRef } from "react";
import type { Diagnostic, SourceFiles } from "../../shared/computer.ts";
import { fileName, type Folder, treeOf } from "../paths.ts";
import type { changedFiles } from "../state.ts";
import styles from "./Studio.module.css";

/** Open when Studio starts for the first time. Their projects are closed, so that the whole solution fits on the screen. */
export const FIRST_OPEN_FOLDERS: readonly string[] = ["src", "tests"];

/** The color of the small square in front of a file. */
function kindOf(path: string): string {
  return /\.cs$/.test(path) ? "csharp" : /\.tsx?$/.test(path) ? "react" : /\.sql$/.test(path) ? "sql" : "other";
}

interface Props {
  readonly files: SourceFiles;
  readonly active: string | null;
  readonly openFolders: readonly string[];
  readonly changes: ReturnType<typeof changedFiles>;
  readonly problems: readonly Diagnostic[];
  readonly onOpen: (path: string) => void;
  readonly onToggle: (folder: string) => void;
}

export function FileTree({ files, active, openFolders, changes, problems, onOpen, onToggle }: Props) {
  const tree = useMemo(() => treeOf(Object.keys(files)), [files]);
  const broken = useMemo(() => new Set(problems.filter(({ severity }) => severity === "error").map(({ file }) => file)), [problems]);
  const changed = useMemo(() => new Set(changes.map(({ path }) => path)), [changes]);
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest" }); // Not returned: in new browsers it is a promise, and React would call it.
  }, [active]);

  const marks = (isBroken: boolean, isChanged: boolean) => (
    <>
      {isBroken && <span className={styles.mark} title="Has errors">!</span>}
      {isChanged && <span className={styles.changedMark} title="Changed since the last commit">•</span>}
    </>
  );
  const listOf = ({ folders, files: own }: Folder, depth: number) => (
    <ul>
      {folders.map((folder) => {
        const isOpen = openFolders.includes(folder.path);
        const isProject = folder.files.some((path) => /\.csproj$|\/package\.json$/.test(path));
        const has = (paths: ReadonlySet<string>) => !isOpen && [...paths].some((path) => path.startsWith(`${folder.path}/`));
        return (
          <li key={folder.path}>
            <button type="button" className={styles.folder} style={{ paddingLeft: 8 + depth * 13 }} title={folder.path} aria-expanded={isOpen} data-project={isProject} onClick={() => onToggle(folder.path)}>
              <span className={styles.name}>{fileName(folder.path)}</span>
              {marks(has(broken), has(changed))}
            </button>
            {isOpen && listOf(folder, depth + 1)}
          </li>
        );
      })}
      {own.map((path) => (
        <li key={path}>
          <button type="button" ref={path === active ? current : null} style={{ paddingLeft: 21 + depth * 13 }} title={path} aria-current={path === active} data-kind={kindOf(path)} onClick={() => onOpen(path)}>
            <span className={`${styles.name} ${broken.has(path) ? styles.brokenFile : ""}`}>{fileName(path)}</span>
            {marks(broken.has(path), changed.has(path))}
          </button>
        </li>
      ))}
    </ul>
  );
  return <nav className={styles.files} aria-label="Files">{listOf(tree, 0)}</nav>;
}
