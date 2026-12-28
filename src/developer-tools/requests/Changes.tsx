// The commits and the changed lines of a pull request.

import type { SourceFiles } from "../../shared/computer.ts";
import { countLines } from "../git/conflicts.ts";
import { diffLines } from "../git/diff-lines.ts";
import type { CommitInfo } from "../git/objects.ts";
import { changedFiles } from "../state.ts";
import { describeSeconds } from "../story-date.ts";
import styles from "./PullRequests.module.css";

export interface Change {
  readonly commits: readonly CommitInfo[];
  readonly before: SourceFiles;
  readonly after: SourceFiles;
}

const SIGNS = { same: " ", added: "+", deleted: "-" };

export function Changes({ change }: { readonly change: Change | null }) {
  if (!change) {
    return <p className={styles.quiet}>Comparing the files…</p>;
  }
  const { commits, before, after } = change;
  const files = changedFiles({ files: after, committed: before });
  return (
    <>
      <section aria-label="Commits">
        <h2>{commits.length === 1 ? "1 commit" : `${commits.length} commits`}</h2>
        <ul className={styles.commits}>
          {commits.map(({ commit, message, author }) => (
            <li key={commit}><code>{commit.slice(0, 7)}</code> <span>{message.split("\n")[0]}</span> <small>{author.name}, {describeSeconds(author.timestamp)}</small></li>
          ))}
        </ul>
      </section>
      <section aria-label="Changed files">
        <h2>{files.length === 1 ? "1 changed file" : `${files.length} changed files`}</h2>
        {files.map(({ path, change: kind }) => {
          const [old, now] = [before[path] ?? "", after[path] ?? ""];
          const { added, deleted } = countLines(old, now);
          return (
            <article key={path} className={styles.file}>
              <h3>{path} <small>{kind !== "changed" && `${kind}, `}<span className={styles.plus}>+{added}</span> <span className={styles.minus}>−{deleted}</span></small></h3>
              <div className={styles.lines} tabIndex={0} role="region" aria-label={`Changes in ${path}`}>
                <table>
                  {diffLines(old, now).map((place, index) => (
                    <tbody key={index}>
                      {place.map((line) => (
                        <tr key={`${line.old} ${line.now}`} className={styles[line.kind]}>
                          <td>{line.old}</td><td>{line.now}</td><td>{SIGNS[line.kind]}</td><td>{line.text}</td>
                        </tr>
                      ))}
                    </tbody>
                  ))}
                </table>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );
}
