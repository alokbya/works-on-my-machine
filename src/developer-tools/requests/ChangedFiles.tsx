// The changed lines of some files, one box for each file. On a coworker's pull request, every line of the new version is a
// button for a remark (PC-14).

import { type ReactNode, useState } from "react";
import type { SourceFiles } from "../../shared/computer.ts";
import { countLines } from "../git/conflicts.ts";
import { diffLines } from "../git/diff-lines.ts";
import { changedFiles } from "../state.ts";
import styles from "./PullRequests.module.css";

const SIGNS = { same: " ", added: "+", deleted: "-" };

export interface Marking {
  /** Left out: the lines are there to read, and `below` still shows what belongs to them. */
  readonly onLine?: ((file: string, line: number) => void) | undefined;
  /** What stands below a line. */
  below(file: string, line: number): ReactNode;
}

interface Props {
  readonly before: SourceFiles;
  readonly after: SourceFiles;
  readonly marking?: Marking;
  /** Offers the lines that did not change, too. */
  readonly canShowAll?: boolean;
}

function ChangedFile({ path, kind, before, after, marking, canShowAll = false }: { readonly path: string; readonly kind: string } & Props) {
  const [all, setAll] = useState(false);
  const [old, now] = [before[path] ?? "", after[path] ?? ""];
  const { added, deleted } = countLines(old, now);
  const onLine = marking?.onLine;
  return (
    <article className={styles.file}>
      <h3>
        {path} <small>{kind !== "changed" && `${kind}, `}<span className={styles.plus}>+{added}</span> <span className={styles.minus}>−{deleted}</span></small>
        {canShowAll && kind === "changed" && <button type="button" onClick={() => setAll(!all)}>{all ? "Show only the changes" : "Show the whole file"}</button>}
      </h3>
      <div className={styles.lines} tabIndex={0} role="region" aria-label={`Changes in ${path}`}>
        <table data-marking={onLine !== undefined}>
          {diffLines(old, now, all ? "all" : undefined).map((place, index) => (
            <tbody key={index}>
              {place.map((line) => {
                const number = line.now;
                const canMark = onLine && number !== null && line.text.trim() !== "";
                const below = number === null ? null : marking?.below(path, number);
                // Whoever selects some code to copy it does not want to mark it.
                const mark = () => canMark && !getSelection()?.toString() && onLine(path, number);
                return [
                  <tr key={`${line.old} ${line.now}`} className={styles[line.kind]} data-can-mark={Boolean(canMark)} onClick={mark}>
                    <td>{line.old}</td>
                    <td>{canMark ? <button type="button" aria-label={`Line ${number}`} onClick={(event) => { event.stopPropagation(); onLine(path, number); }}>{number}</button> : number}</td>
                    <td>{SIGNS[line.kind]}</td><td>{line.text}</td>
                  </tr>,
                  below && <tr key={`below ${number}`} className={styles.below}><td colSpan={4}>{below}</td></tr>,
                ];
              })}
            </tbody>
          ))}
        </table>
      </div>
    </article>
  );
}

export function ChangedFiles(props: Props) {
  const files = changedFiles({ files: props.after, committed: props.before });
  return (
    <section aria-label="Changed files">
      <h2>{files.length === 1 ? "1 changed file" : `${files.length} changed files`}</h2>
      {files.map(({ path, change }) => <ChangedFile key={path} path={path} kind={change} {...props} />)}
    </section>
  );
}
