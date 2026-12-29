// 5 pm (DAY-8), and the small way to go home when that is allowed (DAY-8, DAY-10).

import { useEffect, useRef, useState } from "react";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { LATEST } from "../../shared/time.ts";
import { capital, inWords } from "../conversations.ts";
import { belongsToControl, useFocus, useFreeMouse, useKeys } from "../keys.ts";
import { writtenMissions } from "../score.ts";
import styles from "./FivePm.module.css";
import { TicketList } from "./Recap.tsx";

/** At 5 pm the player may be typing or clicking. For this long, the choice does not react. */
const READY_AFTER_MS = 700;

/** What the ticket system calls open. */
function useOpenTickets(): number {
  const { missions } = useGame();
  return useGameState((state) => writtenMissions(missions).filter((id) => state.missions[id].status !== "closed" && !state.missions[id].closedEarly).length);
}

/** PC-11: a ticket with a pull request is not lost when the player goes home. */
function useInReview(): string {
  const { missions } = useGame();
  const count = useGameState((state) => writtenMissions(missions)
    .filter((id) => state.missions[id].status === "open" && (state.missions[id].inReview || state.missions[id].closedEarly)).length);
  return count === 0 ? "" : ` Marcus reads your open ${count === 1 ? "pull request" : "pull requests"} early tomorrow.`;
}

function notDone(tickets: number): string {
  return `${capital(inWords(tickets))} ${tickets === 1 ? "ticket isn't" : "tickets aren't"} done yet.`;
}

export function FivePm() {
  const game = useGame();
  const open = useOpenTickets();
  const inReview = useInReview();
  const [ready, setReady] = useState(false);
  const panel = useRef<HTMLElement>(null);
  useFocus(panel);
  useFreeMouse();
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), READY_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={styles.shade}>
      <section ref={panel} className={styles.card} aria-label="5 pm" tabIndex={-1}>
        <p className={styles.time}>5:00 pm</p>
        <p className={styles.story}>
          It has been dark for a while. Diane says good night to everyone by name, twice. Gwen already has her coat on:
          “Don't let the cleaner unplug your computer.”
        </p>
        <TicketList />
        <div className={styles.choices}>
          <button type="button" disabled={!ready} onClick={() => game.send({ type: "story/stayed-late" })}>
            <strong>Stay late</strong>
            <span>{open === 0 ? "There is nothing left to finish. The coffee machine is still on." : "Everyone else goes home. Nobody will be there to ask."}</span>
          </button>
          <button type="button" disabled={!ready} onClick={() => game.send({ type: "story/left-office" })}>
            <strong>Go home</strong>
            <span>{open === 0 ? `Everything is closed.${inReview} Standup is tomorrow at 9:00.` : `${notDone(open)}${inReview} Standup is tomorrow at 9:00.`}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

/** A small button in the corner. It asks once more, because going home ends the day. */
export function GoHome() {
  const game = useGame();
  const open = useOpenTickets();
  const inReview = useInReview();
  const looksAround = useGameState(({ player }) => player.view === "room" && !player.holding);
  const isLatest = useGameState((state) => state.clock.minutes >= LATEST);
  const [asking, setAsking] = useState(false);
  const stay = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (asking) {
      document.exitPointerLock();
      stay.current?.focus();
    }
  }, [asking]);
  useKeys((event) => {
    if (asking && event.key === "Escape") {
      setAsking(false);
      return true;
    }
    if (!asking && looksAround && event.key.toLowerCase() === "h" && !event.repeat && !belongsToControl(event, "text")) {
      setAsking(true);
      return true;
    }
    return false;
  });

  if (!asking) {
    return (
      <button type="button" className={styles.goHome} data-beside-monitor={!looksAround} onClick={() => setAsking(true)}>
        {isLatest ? "It's 11:59 pm. Go home" : "Go home"} {looksAround && <kbd>H</kbd>}
      </button>
    );
  }
  return (
    <section className={styles.ask} aria-label="Go home">
      <p>
        {open === 0
          ? `Every ticket is closed.${inReview} Go home?`
          : `${notDone(open)}${inReview} Go home anyway?`}
      </p>
      <button type="button" onClick={() => game.send({ type: "story/left-office" })}>Go home</button>
      <button ref={stay} type="button" onClick={() => setAsking(false)}>Keep working</button>
    </section>
  );
}
