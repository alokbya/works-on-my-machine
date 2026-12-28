// Git inside Studio: what changed, commit, push and pull. The branches are in BranchBar.tsx.

import { type RefObject, useEffect, useState } from "react";
import { commitOf, currentBranch, headOf, MASTER } from "../branches.ts";
import type { CommitInfo } from "../git/objects.ts";
import { fileName, folderOf } from "../paths.ts";
import { isMerged } from "../pull-requests.ts";
import type { GitAnswer } from "../repository.ts";
import { type changedFiles, type DeveloperState, fingerprint, passedCode } from "../state.ts";
import { describeSeconds } from "../story-date.ts";
import { useTools } from "../tools.ts";
import { BranchBar } from "./BranchBar.tsx";
import type { GitMenus } from "./git-menus.ts";
import type { MergeProgress } from "./merge-progress.ts";
import styles from "./Studio.module.css";

/** The commits on the player's computer, newest first, and how many of them the server does not have yet. */
function useHistory(state: DeveloperState): { commits: readonly CommitInfo[]; toPush: number } {
  const [, { repository }] = useTools();
  const head = headOf(state);
  const server = commitOf(state, "tracked", currentBranch(state)) ?? state.branches.origin;
  const [history, setHistory] = useState<{ commits: readonly CommitInfo[]; toPush: number }>({ commits: [], toPush: 0 });
  useEffect(() => {
    let outdated = false;
    Promise.all([repository.history(), repository.toPush()]).then(
      ([commits, toPush]) => { if (!outdated) { setHistory({ commits, toPush }); } },
      (error: unknown) => console.warn("The history could not be read.", error),
    );
    return () => { outdated = true; };
  }, [repository, head, server]);
  return history;
}

/** A merge from the conflicts to the push, and where the player is. */
function MergeSteps({ progress: { files, step, failed }, shown, onOpenConflicts, onTest, onStop }: {
  readonly progress: MergeProgress;
  /** The file whose conflicts are on the screen. */
  readonly shown: string | null;
  readonly onOpenConflicts: (path: string) => void;
  readonly onTest: () => void;
  readonly onStop: () => void;
}) {
  const [sure, setSure] = useState(false);
  const mark = (name: MergeProgress["step"]) => ({ "aria-current": step === name && "step" as const });
  return (
    <div className={styles.merge}>
      <strong>Merge in progress</strong>
      <ol>
        <li {...mark("decide")} data-done={step !== "decide"}>
          Decide each conflict
          {files.map(({ path, left, finished }) => (
            <button key={path} type="button" aria-current={path === shown} onClick={() => onOpenConflicts(path)}>
              <span title={path}>{fileName(path)}</span> <small>{finished ? "finished" : `${left} left`}</small>
            </button>
          ))}
        </li>
        <li {...mark("test")} data-done={step === "commit"}>
          Test the result
          {step === "test" && <button type="button" onClick={onTest}><span>{failed ? "Test it again" : "Test it now"}</span></button>}
        </li>
        <li {...mark("commit")}>Commit</li>
        <li>Push</li>
      </ol>
      <button type="button" title="Your files go back to how they were before the merge" onBlur={() => setSure(false)} onClick={() => sure ? onStop() : setSure(true)}><span>{sure ? "Really? What you decided is lost" : "Stop the merge"}</span></button>
    </div>
  );
}

export function GitPanel({ changes, progress, messageBox, onOpenConflicts, onTest, menus }: {
  readonly changes: ReturnType<typeof changedFiles>;
  /** Null when no merge is going on. */
  readonly progress: MergeProgress | null;
  readonly messageBox: RefObject<HTMLTextAreaElement | null>;
  readonly onOpenConflicts: (path: string) => void;
  readonly onTest: () => void;
  readonly menus: GitMenus;
}) {
  const [state, tools] = useTools();
  const { files, studio: { message, gitSaid, compared, merging }, ready } = state;
  const { repository } = tools;
  const [busy, setBusy] = useState(false);
  const [discarding, setDiscarding] = useState<string | null>(null);
  const { commits, toPush: waiting } = useHistory(state);
  const isDone = isMerged(state);
  const toPush = isDone ? 0 : waiting; // Everything is in master, also when the server has no such branch anymore.

  // What Git said last knows best what comes next. Otherwise it is a push that waits, or a commit of code that passed.
  const passed = passedCode(state.studio) === fingerprint(files);
  const branch = currentBranch(state);
  const isOnMaster = branch === MASTER;
  const said = gitSaid?.next === "request" ? null : gitSaid?.next; // The pull request says itself what it needs.
  const next = progress ? (progress.step === "commit" ? "commit" : null)
    : said ?? (state.refs && (isOnMaster || isDone) && (toPush > 0 || changes.length > 0) ? "branch" : toPush > 0 ? "push" : passed && changes.length > 0 ? "commit" : null);
  const wanted = (button: typeof next) => button === next ? styles.wanted : "";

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
      <BranchBar next={next} busy={!ready || busy} run={run} />
      <div className={styles.remote}>
        <button type="button" disabled={!ready || busy} className={wanted("pull")} onClick={() => void run(isOnMaster || next === "pull" ? repository.pull : repository.updateFromMaster)}>
          {isOnMaster || next === "pull" ? "Pull" : `Update from ${MASTER}`}
        </button>
        <button type="button" disabled={!ready || busy} className={wanted("push")} onClick={() => void run(repository.push)}>
          {toPush > 0 ? `Push (${toPush})` : "Push"}
        </button>
      </div>
      {gitSaid && !(gitSaid.next === "decide" && progress?.step !== "decide") && <p role="status" className={gitSaid.good ? styles.gitGood : styles.gitBad}>{gitSaid.text}</p>}
      {progress && <MergeSteps progress={progress} shown={merging} onOpenConflicts={onOpenConflicts} onTest={onTest} onStop={() => void run(repository.abortMerge)} />}

      <h3>Changes</h3>
      {changes.length === 0 && <p className={styles.quiet}>Nothing changed since the last commit.</p>}
      <ul className={styles.changes}>
        {changes.map(({ path, change }) => (
          <li key={path} onContextMenu={(event) => menus.change(event, path)}>
            <button type="button" aria-label={`Show the changes in ${path}`} aria-current={compared === path} onClick={() => tools.updateStudio({ compared: path, merging: null })}>
              {fileName(path)} <small>{change}</small>
              {folderOf(path) && <small className={styles.where}>{folderOf(path)}</small>}
            </button>
            {/* During a merge, this would also undo what the coworker did. */}
            {progress ? null : discarding === path ? (
              <button type="button" className={styles.danger} onBlur={() => setDiscarding(null)} onClick={() => { repository.discard(path); setDiscarding(null); }}>Really?</button>
            ) : (
              <button type="button" className={styles.discard} aria-label={`Undo all changes in ${path}`} onClick={() => setDiscarding(path)}>Undo</button>
            )}
          </li>
        ))}
      </ul>
      <textarea
        ref={messageBox}
        aria-label="Commit message"
        placeholder="What did you change, and why?"
        rows={3}
        value={message}
        onChange={(event) => tools.updateStudio({ message: event.target.value })}
      />
      <button type="button" className={`${styles.commit} ${wanted("commit")}`} disabled={!ready || busy || (changes.length === 0 && !progress)} onClick={() => void commit()}>Commit</button>

      <h3>History</h3>
      <ol className={styles.history}>
        {commits.slice(0, 12).map(({ commit: id, author, message: text }, index) => (
          <li key={id} className={index < toPush ? styles.unpushed : ""} onContextMenu={(event) => menus.commit(event, id, text)}>
            <span>{text.split("\n")[0]}</span>
            <small>{id.slice(0, 7)}, {author.name}, {describeSeconds(author.timestamp)}{index < toPush && ", not pushed"}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}
