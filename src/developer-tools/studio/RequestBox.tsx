// The pull request of the branch that the player works on, below the branch in Studio (PC-11).

import { useState } from "react";
import { useGame } from "../../shared/hooks.ts";
import { type PullRequest, requestAddress } from "../pull-requests.ts";
import { useRequest } from "../requests/use-request.ts";
import { useTools } from "../tools.ts";
import styles from "./BranchBar.module.css";

function useShow(number: number) {
  const game = useGame();
  return () => {
    game.send({ type: "browser/navigated", address: requestAddress(number) });
    game.send({ type: "computer/tool-opened", tool: "browser" });
  };
}

/** `busy`: Git is doing something else. */
export function OpenRequest({ request, busy }: { readonly request: PullRequest; readonly busy: boolean }) {
  const { missing, problem, merging, merge } = useRequest(request);
  const show = useShow(request.number);
  return (
    <section className={styles.request} aria-label={`Pull request #${request.number}`}>
      <div>
        <button type="button" onClick={show}>Show pull request #{request.number}</button>
        <button type="button" disabled={missing !== null || merging || busy} className={missing === null ? styles.wanted : ""} onClick={() => void merge()}>Merge</button>
      </div>
      <p>{problem ?? missing ?? "Ready to merge."}</p>
    </section>
  );
}

export function ClosedRequest({ request, busy }: { readonly request: PullRequest; readonly busy: boolean }) {
  const [, tools] = useTools();
  const [problem, setProblem] = useState<string | null>(null);
  const open = async () => {
    const answer = await tools.requests.open(request.branch);
    setProblem(typeof answer === "string" ? answer : null);
  };
  return (
    <section className={styles.request} aria-label={`Pull request #${request.number}`}>
      <div><button type="button" disabled={busy} onClick={() => void open()}>Open pull request #{request.number} again</button></div>
      {problem && <p>{problem}</p>}
    </section>
  );
}
