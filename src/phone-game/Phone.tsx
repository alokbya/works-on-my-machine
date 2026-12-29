// The phone in the player's hands: its start screen, and the application that is open (OFF-6, OFF-9).

import { useEffect, useLayoutEffect, useRef } from "react";
import { computerSign } from "../shared/computer-sign.ts";
import { useGame, useGameState, useParts } from "../shared/hooks.ts";
import type { PhoneApp } from "../shared/office.ts";
import type { PhoneProps } from "../shared/parts.ts";
import { computerPhase } from "../shared/state.ts";
import { formatTime } from "../shared/time.ts";
import { HandsBehind, Thumbs } from "./Hands.tsx";
import { listenToKeys } from "./keys.ts";
import styles from "./Phone.module.css";
import { PigeonCommute, type Press } from "./PigeonCommute.tsx";

export function Phone({ paused, bestScore, onFinished, onClose }: PhoneProps) {
  const game = useGame();
  const { music } = useParts();
  const app = useGameState((state) => state.phone.app ?? null);
  const phone = useRef<HTMLDivElement>(null);
  const thumb = useRef<SVGGElement>(null);
  /** Null while nothing on the phone waits for a press. */
  const press = useRef<(from: Press) => void>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });

  // While the game is paused, the keyboard belongs to the "Continue" button.
  useEffect(() => {
    if (paused) {
      return;
    }
    return listenToKeys(phone.current!, { onPress: () => press.current?.("key"), onClose: () => close.current() });
  }, [paused]);
  useEffect(() => {
    if (!paused && !phone.current!.contains(document.activeElement)) {
      phone.current!.focus({ preventScroll: true });
    }
  }, [paused, app]);

  const open = (next: PhoneApp | null) => game.send({ type: "phone/app-opened", app: next });
  return (
    <div
      className={styles.view}
      data-paused={paused}
      onPointerDown={(event) => {
        const target = event.target as Element;
        if (event.button === 0 && !target.closest("button")) {
          press.current?.(target.closest(`.${styles.device}`) ? "phone" : "beside");
        }
      }}
    >
      <div className={styles.phone} ref={phone} tabIndex={-1} role="group" aria-label="Your phone">
        <HandsBehind />
        <div className={styles.device}>
          <span className={styles.speaker} />
          <span className={styles.camera} />
          <button type="button" className={styles.homeButton} aria-label="Start screen" title="Start screen" onClick={() => open(null)} />
          <div className={styles.screen}>
            {app === null && <Home onOpen={open} />}
            {app === "music" && <music.Player on="phone" />}
            {app === "pigeon" && (
              <PigeonCommute
                paused={paused}
                bestScore={bestScore}
                onFinished={onFinished}
                onPress={() => thumb.current?.animate([{ transform: "translate(-7px, 9px)" }, { transform: "none" }], 140)}
                press={press}
              />
            )}
            <span className={styles.glass} />
          </div>
        </div>
        <Thumbs right={thumb} />
        <button type="button" className={styles.putAway} onClick={onClose}>
          Put the phone away <kbd>Esc</kbd>
        </button>
        <Desk />
      </div>
    </div>
  );
}

function Home({ onOpen }: { readonly onOpen: (app: PhoneApp) => void }) {
  const time = useGameState(({ clock }) => formatTime(clock.minutes));
  const day = useGameState(({ clock }) => clock.day);
  return (
    <div className={styles.home}>
      <header>
        <time>{time}</time>
        {day === "tuesday" ? "Tuesday, November 17" : "Wednesday, November 18"}
      </header>
      <ul>
        <li>
          <button type="button" onClick={() => onOpen("pigeon")}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <rect width="64" height="64" fill="#f2b58c" />
              <path d="M0 47h64v17H0z" fill="#6b5583" />
              <path d="M0 44q32 9 64 0" fill="none" stroke="#2b2140" strokeWidth="3" />
              <path d="M12 30q4-10 16-9l8 4q3-9 11-7l5 5-6 1q0 17-15 18-13 0-19-12z" fill="#6478b0" stroke="#2b2140" strokeWidth="2.500" strokeLinejoin="round" />
              <circle cx="45" cy="21" r="1.800" fill="#2b2140" />
            </svg>
            Pigeon Commute
          </button>
        </li>
        <li>
          <button type="button" onClick={() => onOpen("music")}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <rect width="64" height="64" fill="#22383a" />
              <path d="M14 40V33a18 18 0 0 1 36 0v7" fill="none" stroke="#f3ead2" strokeWidth="4.500" />
              <rect x="9" y="35" width="11" height="17" rx="4" fill="#d9a441" />
              <rect x="44" y="35" width="11" height="17" rx="4" fill="#d9a441" />
            </svg>
            Hold Music
          </button>
        </li>
      </ul>
    </div>
  );
}

/** PC-6: the phone covers the sign that says how the player's computer is doing after a crash. */
function Desk() {
  const computer = useGameState(computerSign);
  const isReady = useGameState((state) => computerPhase(state) === "ready");
  return computer && <p className={styles.desk} data-ready={isReady} role="status">Your desk: {computer}</p>;
}
