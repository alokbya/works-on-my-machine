// Git inside Studio: what changed, commit, push and pull.

import { useEffect, useState } from "react";
import type { CommitInfo } from "../git/objects.ts";
import type { GitAnswer } from "../repository.ts";
import { type changedFiles, type DeveloperState } from "../state.ts";
import { describeSeconds } from "../story-date.ts";
import { useTools } from "../tools.ts";
import styles from "./Studio.module.css";

/** The commits on the player's computer, newest first, and how many of them the server does not have yet. */
function useHistory({ branches: { master, origin } }: DeveloperState): { commits: readonly CommitInfo[]; toPush: number } {
  const [, { repository }] = useTools();
  const [history, setHistory] = useState<{ commits: readonly CommitInfo[]; toPush: number }>({ commits: [], toPush: 0 });
  useEffect(() => {
    let outdated = false;
    Promise.all([repository.history(), repository.toPush()]).then(
      ([commits, toPush]) => { if (!outdated) { setHistory({ commits, toPush }); } },
      (error: unknown) => console.warn("The history could not be read.", error),
    );
    return () => { outdated = true; };
  }, [repository, master, origin]);
  return history;
}

export function GitPanel({ changes, onOpen }: {
  readonly changes: ReturnType<typeof changedFiles>;
  readonly onOpen: (path: string) => void;
}) {
  const [state, tools] = useTools();
  const { studio: { message, gitSaid, compared }, merge, ready } = state;
  const { repository } = tools;
  const [busy, setBusy] = useState(false);
  const [discarding, setDiscarding] = useState<string | null>(null);
  const { commits, toPush } = useHistory(state);

  const run = async (command: () => Promise<GitAnswer>): Promise<GitAnswer> => {
    setBusy(true);
    const answer = await tools.git(command);
    setBusy(false);
    return answer;
  };
  const commit = async () => {
    if ((await run(() => repository.commit(message))).good) {
      tools.updateStudio({ message: "", compared: null });
    }
  };

  return (
    <div className={styles.git}>
      <div className={styles.remote}>
        <button type="button" disabled={!ready || busy} onClick={() => void run(repository.pull)}>Pull</button>
        <button type="button" disabled={!ready || busy} className={toPush > 0 ? styles.wanted : ""} onClick={() => void run(repository.push)}>
          {toPush > 0 ? `Push (${toPush})` : "Push"}
        </button>
      </div>
      {gitSaid && <p role="status" className={gitSaid.good ? styles.gitGood : styles.gitBad}>{gitSaid.text}</p>}
      {merge && (
        <div className={styles.merge}>
          <strong>Merge in progress</strong>
          {merge.conflicts.map((path) => <button key={path} type="button" onClick={() => onOpen(path)}>Edit {path}</button>)}
        </div>
      )}

      <h3>Changes</h3>
      {changes.length === 0 && <p className={styles.quiet}>Nothing changed since the last commit.</p>}
      <ul className={styles.changes}>
        {changes.map(({ path, change }) => (
          <li key={path}>
            <button type="button" aria-label={`Show the changes in ${path}`} aria-current={compared === path} onClick={() => tools.updateStudio({ compared: path })}>
              {path} <small>{change}</small>
            </button>
            {discarding === path ? (
              <button type="button" className={styles.danger} onBlur={() => setDiscarding(null)} onClick={() => { repository.discard(path); setDiscarding(null); }}>Really?</button>
            ) : (
              <button type="button" className={styles.discard} aria-label={`Undo all changes in ${path}`} onClick={() => setDiscarding(path)}>Undo</button>
            )}
          </li>
        ))}
      </ul>
      <textarea
        aria-label="Commit message"
        placeholder="What did you change, and why?"
        rows={3}
        value={message}
        onChange={(event) => tools.updateStudio({ message: event.target.value })}
      />
      <button type="button" className={styles.commit} disabled={!ready || busy || (changes.length === 0 && !merge)} onClick={() => void commit()}>Commit</button>

      <h3>History</h3>
      <ol className={styles.history}>
        {commits.slice(0, 12).map(({ commit: id, author, message: text }, index) => (
          <li key={id} className={index < toPush ? styles.unpushed : ""}>
            <span>{text.split("\n")[0]}</span>
            <small>{id.slice(0, 7)}, {author.name}, {describeSeconds(author.timestamp)}{index < toPush && ", not pushed"}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}
