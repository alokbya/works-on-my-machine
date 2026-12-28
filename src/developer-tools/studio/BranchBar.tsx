// The branch that the player works on, and the way to another one (PC-11). Shows nothing on a day without branches.

import { type FormEvent, useState } from "react";
import { useGame } from "../../shared/hooks.ts";
import { branchesIn, commitOf, currentBranch, MASTER } from "../branches.ts";
import { isMerged, requestAddress } from "../pull-requests.ts";
import type { GitAnswer } from "../repository.ts";
import { useTools } from "../tools.ts";
import styles from "./BranchBar.module.css";

export function BranchBar({ next, busy, run }: {
  readonly next: GitAnswer["next"];
  readonly busy: boolean;
  readonly run: (command: () => Promise<GitAnswer>) => Promise<GitAnswer>;
}) {
  const game = useGame();
  const [state, tools] = useTools();
  const { repository } = tools;
  const [open, setOpen] = useState<"list" | "new" | null>(null);
  const [name, setName] = useState("");
  /** The branch whose commits would be lost. */
  const [sure, setSure] = useState<string | null>(null);
  if (!state.refs) {
    return null;
  }
  const current = currentBranch(state);
  const request = tools.requests.openFor(current);
  const isDone = isMerged(state);

  /** The number of the ticket, or the next name like it that is free. */
  const suggest = () => {
    const ticket = tools.ticketNumber() ?? "my-branch";
    const isTaken = (branch: string) => commitOf(state, "local", branch) !== undefined || commitOf(state, "server", branch) !== undefined;
    let suggested = ticket;
    for (let number = 2; isTaken(suggested); number++) {
      suggested = `${ticket}-${number}`;
    }
    return suggested;
  };
  const create = async (event: FormEvent) => {
    event.preventDefault();
    if ((await run(() => repository.startBranch(name.trim()))).good) {
      setOpen(null);
    }
  };
  const switchTo = async (branch: string) => {
    if ((await run(() => repository.switchTo(branch))).good) {
      setOpen(null);
    }
  };
  const remove = async (branch: string) => {
    const { outcome } = await run(() => repository.deleteBranch(branch, sure === branch));
    setSure(outcome === "not merged" ? branch : null);
  };
  const showRequest = () => {
    game.send({ type: "browser/navigated", address: requestAddress(request?.number ?? current) });
    game.send({ type: "computer/tool-opened", tool: "browser" });
  };

  return (
    <div className={styles.bar}>
      <div>
        <button type="button" className={styles.current} aria-expanded={open === "list"} aria-label={`Branch ${current}, show all`} onClick={() => setOpen(open === "list" ? null : "list")}>
          <span>{current}</span> <span aria-hidden="true">▾</span>
        </button>
        <button type="button" disabled={busy} className={next === "branch" && open !== "new" ? styles.wanted : ""} aria-expanded={open === "new"} onClick={() => { setName(suggest()); setOpen(open === "new" ? null : "new"); }}>New branch</button>
      </div>
      {open === "list" && (
        <ul aria-label="Branches">
          {branchesIn(state, "local").map(([branch]) => (
            <li key={branch}>
              <button type="button" disabled={busy} aria-current={branch === current} onClick={() => void switchTo(branch)}>{branch}</button>
              {branch !== MASTER && branch !== current && (
                <button type="button" disabled={busy} aria-label={`Delete ${branch}`} onBlur={() => setSure(null)} onClick={() => void remove(branch)}>{sure === branch ? "Really?" : "Delete"}</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {open === "new" && (
        <form onSubmit={(event) => void create(event)}>
          <input autoFocus aria-label="Name of the new branch" spellCheck={false} value={name} onChange={(event) => setName(event.target.value)} />
          <button type="submit" disabled={busy || !name.trim()} className={next === "branch" ? styles.wanted : ""}>Create</button>
        </form>
      )}
      {isDone && <p>{current} is merged. The next change gets a new branch.</p>}
      {current !== MASTER && !isDone && commitOf(state, "server", current) !== undefined && (
        <button type="button" className={next === "request" ? styles.wanted : ""} onClick={showRequest}>{request ? `Show pull request #${request.number}` : "Open pull request"}</button>
      )}
    </div>
  );
}
