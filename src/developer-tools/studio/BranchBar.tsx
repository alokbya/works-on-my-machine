// The branch that the player works on, and the way to another one (PC-11). Shows nothing on a day without branches.

import { type FormEvent, useState } from "react";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { currentMission } from "../../shared/state.ts";
import { branchesIn, commitOf, currentBranch, MASTER } from "../branches.ts";
import { isMerged } from "../pull-requests.ts";
import type { GitAnswer } from "../repository.ts";
import { useTools } from "../tools.ts";
import styles from "./BranchBar.module.css";
import { ClosedRequest, OpenRequest } from "./RequestBox.tsx";

export function BranchBar({ next, busy, run }: {
  readonly next: GitAnswer["next"];
  readonly busy: boolean;
  readonly run: (command: () => Promise<GitAnswer>) => Promise<GitAnswer>;
}) {
  const [state, tools] = useTools();
  const { repository } = tools;
  const [open, setOpen] = useState<"list" | "new" | null>(null);
  const [name, setName] = useState("");
  /** The branch whose commits would be lost. */
  const [sure, setSure] = useState<string | null>(null);
  const game = useGame();
  const current = currentBranch(state);
  const request = tools.requests.current();
  /** The ticket that came while this branch is in review. */
  const nextTicket = useGameState((now) => {
    const mission = currentMission(now);
    return request?.status === "open" && request.ticket && mission && mission !== request.ticket && !now.missions[mission].inReview && !now.missions[mission].closedEarly ? game.missions[mission]?.ticket.number : undefined;
  });
  if (!state.refs) {
    return null;
  }
  const isDone = isMerged(state);
  const onlyOnServer = branchesIn(state, "tracked").filter(([branch]) => commitOf(state, "local", branch) === undefined);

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
  const get = async (branch: string, commit: string) => {
    const change = async () => {
      const answer = await repository.switchTo(branch, commit);
      return answer.good ? { ...answer, text: `You are on ${branch} now, as it is on the server.` } : answer;
    };
    if ((await run(change)).good) {
      repository.remember(branch);
      setOpen(null);
    }
  };
  const removeOnServer = async (branch: string) => {
    if (sure !== branch) {
      setSure(branch);
      return;
    }
    await run(() => repository.deleteOnServer(branch));
    setSure(null);
  };

  return (
    <div className={styles.bar}>
      <div>
        <button type="button" className={styles.current} aria-expanded={open === "list"} aria-label={`Branch ${current}, show all`} onClick={() => { void repository.fetch(true); setOpen(open === "list" ? null : "list"); }}>
          <span>{current}</span> <span aria-hidden="true">▾</span>
        </button>
        <button type="button" disabled={busy} className={next === "branch" && open !== "new" ? styles.wanted : ""} aria-expanded={open === "new"} onClick={() => { setName(suggest()); setOpen(open === "new" ? null : "new"); }}>New branch</button>
      </div>
      {open === "list" && (
        <ul aria-label="Branches">
          {branchesIn(state, "local").map(([branch, commit]) => (
            <li key={branch}>
              <button type="button" disabled={busy} aria-current={branch === current} onClick={() => void switchTo(branch)}>{branch}</button>
              {branch !== MASTER && branch !== current && (
                <>
                  <button type="button" disabled={busy} aria-label={`Merge ${branch} into ${current}`} title={`Merge into ${current}`} onClick={() => void run(() => repository.merge(branch, commit, `Merge branch '${branch}' into ${current}`, true))}>Merge</button>
                  <button type="button" disabled={busy} aria-label={`Delete ${branch}`} onBlur={() => setSure(null)} onClick={() => void remove(branch)}>{sure === branch ? "Really?" : "Delete"}</button>
                </>
              )}
            </li>
          ))}
          {onlyOnServer.map(([branch, commit]) => (
            <li key={`origin/${branch}`}>
              <button type="button" disabled={busy} title={`Get ${branch} from the server`} onClick={() => void get(branch, commit)}>origin/{branch}</button>
              <button type="button" disabled={busy} aria-label={`Delete ${branch} on the server`} onBlur={() => setSure(null)} onClick={() => void removeOnServer(branch)}>{sure === branch ? "Really?" : "Delete"}</button>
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
      {nextTicket && <p>{current} is in review. {nextTicket} gets its own branch.</p>}
      {request?.status === "open" && <OpenRequest key={request.number} request={request} busy={busy} />}
      {request?.status === "closed" && commitOf(state, "server", current) !== undefined && <ClosedRequest key={request.number} request={request} busy={busy} />}
    </div>
  );
}
