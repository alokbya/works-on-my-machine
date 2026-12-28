// What the monitor shows instead of the desktop: the blue screen (PC-6), the start, and the dark while the computer sleeps
// or is off (PC-9). Everything on them is invented, like the rest of the computer.

import { useEffect, useRef } from "react";
import { useGame, useGameState } from "../shared/hooks.ts";
import { restartDone } from "../shared/state.ts";
import { FenestraIcon } from "./icons.tsx";
import styles from "./PowerScreens.module.css";

/** One line for each story minute of the start. */
const STEPS = [
  "Looking for the disk",
  "Counting your files",
  "Asking the network who you are",
  "Hanging up the wallpaper",
];

export function BlueScreen() {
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

export function StartScreen() {
  const done = useGameState(restartDone);
  const again = useGameState((state) => state.computer.power === undefined);
  const current = Math.min(STEPS.length - 1, Math.floor(done * STEPS.length));
  return (
    <div className={`${styles.crash} ${styles.restart}`} role="status">
      <FenestraIcon size={54} />
      <h1>{again ? "Starting again" : "Starting Fenestra"}</h1>
      <div className={styles.bar} role="progressbar" aria-label="Restart" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)}>
        <span style={{ width: `${Math.max(0.04, done) * 100}%` }} />
      </div>
      <ul>
        {STEPS.slice(0, current + 1).map((step, index) => <li key={step}>{step}{index < current ? ": done" : "…"}</li>)}
      </ul>
    </div>
  );
}

/** PC-9: nothing but the way back. Any key wakes a computer, but only its button turns it on. */
export function DarkScreen({ label, event, note }: { readonly label: string; readonly event: "power/awake" | "power/starting"; readonly note: string }) {
  const game = useGame();
  const button = useRef<HTMLButtonElement>(null);
  const isAsleep = event === "power/awake";
  const goOn = () => game.send({ type: event });
  const isInFront = useGameState(({ player }) => player.view === "monitor");
  useEffect(() => {
    if (isInFront) {
      button.current!.focus();
    }
  }, [isInFront]);
  return (
    <div
      className={`${styles.crash} ${styles.dark}`}
      onClick={isAsleep ? goOn : undefined}
      onKeyDown={(pressed) => {
        if (isAsleep && pressed.key.length === 1 && !pressed.ctrlKey && !pressed.metaKey && !pressed.altKey) {
          pressed.preventDefault(); // Otherwise the space bar would also click the button.
          goOn();
        }
      }}
    >
      <button ref={button} type="button" onClick={(clicked) => { clicked.stopPropagation(); goOn(); }}>
        <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
          <path d="M16 4v12M10 8a10 10 0 1 0 12 0" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" />
        </svg>
        {label}
      </button>
      <p>{note}</p>
    </div>
  );
}
