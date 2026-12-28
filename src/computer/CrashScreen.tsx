// The blue screen and the restart (PC-6). Everything on them is invented, like the rest of the computer.

import { useGameState } from "../shared/hooks.ts";
import { restartDone } from "../shared/state.ts";
import styles from "./CrashScreen.module.css";

/** One line for each story minute of the restart. */
const STEPS = [
  "Looking for the disk",
  "Counting your files",
  "Asking the network who you are",
  "Hanging up the wallpaper",
];

function BlueScreen() {
  return (
    <div className={`${styles.crash} ${styles.blue}`} role="alert">
      <h1>This computer has stopped.</h1>
      <p>It was not something you did. It was probably not something anyone did.</p>
      <p>Your files, notes and queries are safe. The open windows are gone.</p>
      <dl>
        <dt>Stopped in</dt><dd>CYAN.DRV (printer)</dd>
        <dt>Reason</dt><dd>REASON_NOT_FOUND</dd>
        <dt>Asset</dt><dd>0417</dd>
      </dl>
      <p>It starts again by itself in a moment. You do not have to press anything, and you do not have to watch.</p>
    </div>
  );
}

function Restart() {
  const done = useGameState(restartDone);
  const current = Math.min(STEPS.length - 1, Math.floor(done * STEPS.length));
  return (
    <div className={`${styles.crash} ${styles.restart}`} role="status">
      <h1>Starting again</h1>
      <div className={styles.bar} role="progressbar" aria-label="Restart" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)}>
        <span style={{ width: `${Math.max(0.04, done) * 100}%` }} />
      </div>
      <ul>
        {STEPS.slice(0, current + 1).map((step, index) => <li key={step}>{step}{index < current ? ": done" : "…"}</li>)}
      </ul>
    </div>
  );
}

export function CrashScreen() {
  const isBlue = useGameState((state) => state.computer.crash?.phase === "blue");
  return isBlue ? <BlueScreen /> : <Restart />;
}
