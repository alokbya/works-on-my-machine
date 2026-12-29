// The changed lines of a pull request, and its commits below them.

import type { SourceFiles } from "../../shared/computer.ts";
import type { CommitInfo } from "../git/objects.ts";
import { describeSeconds } from "../story-date.ts";
import { ChangedFiles } from "./ChangedFiles.tsx";
import styles from "./PullRequests.module.css";

export interface Change {
  readonly commits: readonly CommitInfo[];
  readonly before: SourceFiles;
  readonly after: SourceFiles;
}

export function Changes({ change }: { readonly change: Change | null }) {
  if (!change) {
    return <p className={styles.quiet}>Comparing the files…</p>;
  }
  const { commits, before, after } = change;
  return (
    <>
      <ChangedFiles before={before} after={after} />
      <section aria-label="Commits">
        <h2>{commits.length === 1 ? "1 commit" : `${commits.length} commits`}</h2>
        <ul className={styles.commits}>
          {commits.map(({ commit, message, author }) => (
            <li key={commit}><code>{commit.slice(0, 7)}</code> <span>{message.split("\n")[0]} <small>{author.name}, {describeSeconds(author.timestamp)}</small></span></li>
          ))}
        </ul>
      </section>
    </>
  );
}
