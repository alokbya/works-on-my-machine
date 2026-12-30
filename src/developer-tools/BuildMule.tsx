// Build Mule: every push, what it did with it, and the complete log.

import { useEffect, useState } from "react";
import { copyText } from "../shared/clipboard.ts";
import { type MenuItem, useContextMenu } from "../shared/context-menu.ts";
import { useGameState } from "../shared/hooks.ts";
import styles from "./BuildMule.module.css";
import type { MuleBuild } from "./state.ts";
import { useTools } from "./tools.ts";

const LABELS: Readonly<Record<MuleBuild["status"], string>> = {
  "waiting": "In the queue",
  "running": "Building",
  "passed": "Passed",
  "tests failed": "Tests failed",
  "did not compile": "Did not compile",
  "stopped": "Stopped",
};

const STEPS = ["Fetch", "Compile", "Test", "Deploy"];
/** PC-11: a branch does not go to the test site. */
const BRANCH_STEPS = STEPS.slice(0, -1);

function look(status: MuleBuild["status"]): string | undefined {
  return status === "passed" ? styles.passed : status === "waiting" || status === "running" ? styles.active : styles.failed;
}

/** While a build runs: which step it is at. */
function Progress({ build: { startsAt, endsAt, status, branch } }: { readonly build: MuleBuild }) {
  const steps = branch ? BRANCH_STEPS : STEPS;
  const done = useGameState(({ clock }) => status === "waiting" ? 0 : Math.min(1, Math.max(0, (clock.minutes - startsAt) / (endsAt - startsAt || 1))));
  const step = status === "waiting" ? -1 : Math.min(steps.length - 1, Math.floor(done * steps.length));
  return (
    <div className={styles.progress}>
      <div role="progressbar" aria-label="Build progress" aria-valuenow={Math.round(done * 100)}><div style={{ width: `${done * 100}%` }} /></div>
      <ol>{steps.map((name, index) => <li key={name} aria-current={index === step}>{name}</li>)}</ol>
      <p>{status === "waiting" ? "Waiting for its turn." : "The mule is walking. It does not walk faster when watched."}</p>
    </div>
  );
}

const logItem = ({ log }: MuleBuild): MenuItem => ({ label: "Copy the log", disabled: !log, run: () => void copyText(log ?? "") });

export function BuildMule() {
  const [{ builds, refs }] = useTools();
  const menu = useContextMenu();
  const target = useGameState(state => state.computer.showBuild);
  const [chosen, setChosen] = useState<number | null>(target ?? null);
  useEffect(() => { if (target !== undefined) setChosen(target); }, [target]);
  const newest = [...builds].reverse();
  // Follows the newest build until the player picks another one.
  const build = builds.find(({ number }) => number === chosen) ?? newest[0];
  const deployed = newest.find((other) => other.deployed);
  const choose = ({ number }: MuleBuild) => setChosen(number === newest[0]?.number ? null : number);
  return (
    <div className={styles.mule}>
      <header>
        <strong>customer-lookup</strong>
        <span>{refs ? "builds every push, and puts master on the test site" : "builds every push to master"}</span>
        <span className={styles.site}>{deployed ? `On the test site: build #${deployed.number}` : "Nothing is on the test site yet"}</span>
      </header>
      <nav aria-label="Builds">
        {newest.map((item) => (
          <button
            key={item.number}
            type="button"
            aria-pressed={item.number === build?.number}
            onClick={() => choose(item)}
            onContextMenu={(event) => menu.open(event, [
              { label: "Show this build", run: () => choose(item) },
              logItem(item),
              { label: "Copy the commit message", run: () => void copyText(item.message) },
            ])}
          >
            <span className={look(item.status)}>{LABELS[item.status]}</span>
            <strong>#{item.number}{refs && <span className={styles.branch}>{item.branch ?? "master"}</span>}</strong>
            <span className={styles.message}>{item.message.split("\n")[0]}</span>
            <small>{item.author}, {item.pushed}</small>
          </button>
        ))}
      </nav>
      <main onContextMenu={(event) => menu.open(event, [build && logItem(build)])}>
        {build && (
          <article key={build.number}>
            <h3>Build #{build.number}{refs && ` of ${build.branch ?? "master"}`} <span className={look(build.status)}>{LABELS[build.status]}</span></h3>
            {build.status === "waiting" || build.status === "running"
              ? <Progress build={build} />
              : <pre tabIndex={0} aria-label={`Log of build #${build.number}`}>{build.log ?? "The log is being fetched from the archive…"}</pre>}
          </article>
        )}
      </main>
    </div>
  );
}
