// The end of the game (STU-3). Covers the whole view.

import { useRef } from "react";
import { useGame, useGameState, useOwnData } from "../../shared/hooks.ts";
import { StaffPhoto } from "../../shared/StaffPhoto.tsx";
import { pictures, mugs, bands, type Decor } from "../../shared/desk.ts";
import type { Score } from "../../shared/story.ts";
import { Morning } from "../commute/Ride.tsx";
import { commentOn, describeOpinion } from "../conversations.ts";
import { useFocus } from "../keys.ts";
import { type DayResult, MOST_POINTS, type Outcome, outcomeOf, resultOf, totalOf } from "../score.ts";
import type { StoryState } from "../state.ts";
import { describeDay } from "./Recap.tsx";
import styles from "./ScoreScreen.module.css";

const VERDICTS: readonly (readonly [from: number, text: string])[] = [
  [90, "Build passed"],
  [65, "Build passed, with warnings"],
  [35, "Build unstable"],
  [0, "Build failed"],
];

function describeUpdate(outcome: Outcome, { closed, total, introduction }: DayResult): string {
  const unfinished = total - closed;
  const hardOnes = introduction === "confident" && unfinished > 0 ? " You had asked for the hard ones, so that cost more." : "";
  switch (outcome) {
    case "clear":
      return unfinished === 0
        ? "Straightforward, with full credit."
        : `Straightforward, with ${unfinished === 1 ? "one ticket" : `${unfinished} tickets`} unfinished.${hardOnes}`;
    case "gets-by":
      return `Roundabout, and nobody asked.${hardOnes}`;
    case "falls-apart":
      return "Roundabout, until Diane asked one question.";
    case "undersold":
      return "Roundabout, although everything was done. A plain sentence was worth 15.";
  }
}

/**
 * The page's frame already has a button for this, with its question and its care for the save. Folders have no other
 * way to start again, so this presses that button.
 */
function startNewDay(): void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>("#root > header button")];
  buttons.find(({ textContent }) => textContent === "Start a new day")?.click();
}

/** A Wednesday snapshot of the chosen objects. The adjacent text names each item. */
function Souvenir({ decor }: { decor: Decor }) {
  return (
    <svg viewBox="0 0 132 72" width="109" aria-hidden="true" className={styles.souvenir}>
      <rect x="1" y="1" width="130" height="70" rx="3" fill="#fff5d8" />
      <path d="M5 5H127V60H5Z" fill="#9cc7cc" />
      <path d="M5 30H127V60H5Z" fill="#a8b8a1" />
      <path d="M5 47H127V64H5Z" fill="#cc925d" />
      <path d="M5 64H127V67H5Z" fill="#815335" />
      <path d="M22 49V15H39" stroke="#235249" fill="none" strokeWidth="4" />
      {decor.lamp && <path d="M31 22H48L64 49H18Z" fill="#ffe2a1" opacity=".8" />}
      <path d="M34 12H45L50 24H28Z M12 51H32V47H12Z" fill="#266052" />
      {decor.photo > 0 && (
        <g transform="translate(39 29) rotate(-4)">
          <path d="M0 0H33V26H0Z" fill="#69422c" />
          <path d="M3 3H30V23H3Z" fill="#f6d38b" />
          {decor.photo === 1 ? (
            <>
              <circle cx="10" cy="10" r="4" fill="#ff9957" />
              <path d="M3 23L14 12L20 17L24 10L30 18V23Z" fill="#236b68" />
            </>
          ) : decor.photo === 2 ? (
            <>
              <circle cx="16" cy="13" r="8" fill="#bf7541" />
              <path d="M7 6L5 15L14 7ZM24 6L28 15L19 7Z" fill="#77372a" />
              <circle cx="16" cy="15" r="2" />
            </>
          ) : (
            <>
              <circle cx="17" cy="12" r="8" fill="#ffe02e" />
              <circle cx="14" cy="10" r="1.5" />
              <path d="M10 12L4 15L12 16Z" fill="#de6724" />
              <path d="M12 18L22 23V18L12 23Z" fill="#842933" />
            </>
          )}
        </g>
      )}
      {decor.plant && (
        <g transform={decor.turned ? "translate(207 0) scale(-1 1)" : ""}>
          <path d="M103 40Q73 18 90 17Q102 18 103 40Q97 0 109 10Q115 12 103 40Q119 10 121 25Q121 31 103 40" fill="#287052" />
          <path d="M91 36H116L112 54H95Z" fill="#ac5436" />
          <path d="M90 35H117V40H90Z" fill="#e98250" />
        </g>
      )}
      {decor.mug > 0 && (
        <g fill={bands[decor.mug]}>
          <circle cx="88" cy="49" r="5" stroke={bands[decor.mug]} strokeWidth="3" fill="none" />
          <rect x="72" y="40" width="16" height="18" rx="3" />
          <path d="M72 44H88V47H72Z" fill="#ffe5a6" />
        </g>
      )}
    </svg>
  );
}

export function ScoreScreen() {
  const game = useGame();
  const [{ facts }] = useOwnData<StoryState>("story");
  const state = useGameState((current) => current);
  const card = useRef<HTMLElement>(null);
  useFocus(card);
  const { score, update } = state.story;
  if (!score || !update) {
    return null;
  }
  const result = resultOf(state, game.missions);
  const outcome = outcomeOf(result, update);
  const total = totalOf(score);
  const rows: readonly { readonly part: keyof Score; readonly name: string; readonly why: string }[] = [
    { part: "tickets", name: "Tickets", why: `${result.closed} of ${result.total} closed.` },
    { part: "opinion", name: "The team's opinion", why: describeOpinion(result.opinion) },
    { part: "update", name: "Your update", why: describeUpdate(outcome, result) },
  ];
  return (
    <div className={styles.view}>
      <Morning />
      <div className={styles.scroll}>
        <section ref={card} className={styles.card} aria-label="Your score" tabIndex={-1}>
          <header>
            <p className={styles.total}>
              <strong>{total}</strong> of 100
            </p>
            <div>
              <h1>{VERDICTS.find(([from]) => total >= from)![1]}</h1>
              <p className={styles.comment}>{commentOn(outcome, result)}</p>
            </div>
          </header>
          <dl>
            {rows.map(({ part, name, why }) => (
              <div key={part}>
                <dt>{name}</dt>
                <dd className={styles.points}>
                  {score[part]} of {MOST_POINTS[part]}
                </dd>
                <dd className={styles.bar} aria-hidden="true">
                  <i style={{ width: `${(100 * score[part]) / MOST_POINTS[part]}%` }} />
                </dd>
                <dd className={styles.why}>{why}</dd>
              </div>
            ))}
          </dl>
          <div className={styles.keepsake}>
            <StaffPhoto look={state.desk.look} width={60} />
            <div>
              <b>{state.player.name}</b> · Developer
              <br />
              <small>
                {state.desk.strip !== "absent" ? (
                  <>Under the brass plate, your paper strip reads “{state.desk.crossed ? <s>New</s> : "New"} developer”.</>
                ) : (
                  "Facilities put your name up before you arrived."
                )}
              </small>
              {state.desk.unpacked && (
                <small>
                  {[pictures[state.desk.decor.photo], mugs[state.desk.decor.mug], state.desk.decor.plant && "Window plant"]
                    .filter((item) => item && item !== "Empty")
                    .join(" · ")}
                </small>
              )}
            </div>
            <Souvenir decor={state.desk.decor} />
          </div>
          {state.desk.example && <p>You showed Sam a print sequence that broke his fix.</p>}
          <p className={styles.facts}>{describeDay(facts)}</p>
          <button type="button" onClick={startNewDay}>
            Start a new day
          </button>
        </section>
      </div>
    </div>
  );
}
