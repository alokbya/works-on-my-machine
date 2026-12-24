// Build Mule: every push, what it did with it, and the complete log.

import { useState } from "react";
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

function look(status: MuleBuild["status"]): string | undefined {
  return status === "passed" ? styles.passed : status === "waiting" || status === "running" ? styles.active : styles.failed;
}

/** While a build runs: which step it is at. */
function Progress({ build: { startsAt, endsAt, status } }: { readonly build: MuleBuild }) {
  const done = useGameState(({ clock }) => status === "waiting" ? 0 : Math.min(1, Math.max(0, (clock.minutes - startsAt) / (endsAt - startsAt || 1))));
  const step = status === "waiting" ? -1 : Math.min(STEPS.length - 1, Math.floor(done * STEPS.length));
  return (
    <div className={styles.progress}>
      <div role="progressbar" aria-label="Build progress" aria-valuenow={Math.round(done * 100)}><div style={{ width: `${done * 100}%` }} /></div>
      <ol>{STEPS.map((name, index) => <li key={name} aria-current={index === step}>{name}</li>)}</ol>
      <p>{status === "waiting" ? "Waiting for its turn." : "The mule is walking. It does not walk faster when watched."}</p>
    </div>
  );
}

export function BuildMule() {
  const [{ builds }] = useTools();
  const [chosen, setChosen] = useState<number | null>(null);
  const newest = [...builds].reverse();
  // Follows the newest build until the player picks another one.
  const build = builds.find(({ number }) => number === chosen) ?? newest[0];
  const deployed = newest.find((other) => other.deployed);
  return (
    <div className={styles.mule}>
      <header>
        <strong>customer-lookup</strong>
        <span>builds every push to master</span>
        <span className={styles.site}>{deployed ? `On the test site: build #${deployed.number}` : "Nothing is on the test site yet"}</span>
      </header>
      <nav aria-label="Builds">
        {newest.map((item) => (
          <button key={item.number} type="button" aria-pressed={item.number === build?.number} onClick={() => setChosen(item.number === newest[0]?.number ? null : item.number)}>
            <span className={look(item.status)}>{LABELS[item.status]}</span>
            <strong>#{item.number}</strong>
            <span className={styles.message}>{item.message.split("\n")[0]}</span>
            <small>{item.author}, {item.pushed}</small>
          </button>
        ))}
      </nav>
      <main>
        {build && (
          <article key={build.number}>
            <h3>Build #{build.number} <span className={look(build.status)}>{LABELS[build.status]}</span></h3>
            {build.status === "waiting" || build.status === "running"
              ? <Progress build={build} />
              : <pre tabIndex={0} aria-label={`Log of build #${build.number}`}>{build.log ?? "The log is being fetched from the archive…"}</pre>}
          </article>
        )}
      </main>
    </div>
  );
}
