// The end of the game (STU-3). Covers the whole view.

import { useRef } from "react";
import { useGame, useGameState, useOwnData } from "../../shared/hooks.ts";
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

import { StaffPhoto } from "../../shared/StaffPhoto.tsx";
import { pictures, mugs } from "../../shared/desk.ts";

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
            <p className={styles.total}><strong>{total}</strong> of 100</p>
            <div>
              <h1>{VERDICTS.find(([from]) => total >= from)![1]}</h1>
              <p className={styles.comment}>{commentOn(outcome, result)}</p>
            </div>
          </header>
          <dl>
            {rows.map(({ part, name, why }) => (
              <div key={part}>
                <dt>{name}</dt>
                <dd className={styles.points}>{score[part]} of {MOST_POINTS[part]}</dd>
                <dd className={styles.bar} aria-hidden="true"><i style={{ width: `${100 * score[part] / MOST_POINTS[part]}%` }} /></dd>
                <dd className={styles.why}>{why}</dd>
              </div>
            ))}
          </dl>
          <div className={styles.keepsake}>
            <StaffPhoto look={state.desk.look} width={60}/>
            <div><b>{state.player.name}</b> · Developer<br/>
              <small>{state.desk.strip !== "absent" ? <>Under the brass plate, your paper strip reads “<s>New</s> developer”.</> : "Facilities put your name up before you arrived."}</small>
              {state.desk.unpacked && <small>{[pictures[state.desk.decor.photo],mugs[state.desk.decor.mug],state.desk.decor.plant && "Window plant"].filter(item=>item && item!=="Empty").join(" · ")}</small>}
            </div>
          </div>
          {state.desk.example && <p>You showed Sam a print sequence that broke his fix.</p>}
          <p className={styles.facts}>{describeDay(facts)}</p>
          <button type="button" onClick={startNewDay}>Start a new day</button>
        </section>
      </div>
    </div>
  );
}
