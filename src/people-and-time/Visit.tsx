// The conversation at the desk (PPL-2), and the short talk after walking up to someone. It lies at the bottom of the
// first-person view, so that the coworker stays visible above it.

import { type CSSProperties, useEffect, useRef } from "react";
import { useGame, useGameState, useOwnData } from "../shared/hooks.ts";
import { PEOPLE } from "../shared/people.ts";
import { STAGES } from "../shared/story.ts";
import { COLORS, firstName, isTextField } from "./look.ts";
import type { PeopleState, Talk } from "./state.ts";
import { choose } from "./talks.ts";
import styles from "./Visit.module.css";

/** Older lines disappear, so that the panel keeps its size. */
const LINES_SHOWN = 4;

function TalkPanel({ talk }: { readonly talk: Talk }) {
  const game = useGame();
  const [, own] = useOwnData<PeopleState>("people-and-time");
  const minutes = useGameState((state) => state.clock.minutes);
  const panel = useRef<HTMLElement>(null);
  const { kind, person, lines, choices, readyAt } = talk;
  const said = lines.filter(({ at }) => at <= minutes);
  const canChoose = choices.length > 0 && minutes >= readyAt;
  const isEnding = choices.length === 0 && said.length === lines.length;

  useEffect(() => {
    // The player was typing when the visitor arrived. The keys must not go on into the code.
    if (kind === "visit" || isTextField(document.activeElement)) {
      panel.current?.focus({ preventScroll: true });
    }
  }, [kind]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const index = ["1", "2", "3", "4"].indexOf(event.key);
      const typing = isTextField(event.target);
      if (index >= 0 && !typing && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey && choose({ game, own }, index)) {
        event.preventDefault();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [game, own]);

  return (
    <section
      ref={panel}
      className={styles.panel}
      style={{ "--person": COLORS[person] } as CSSProperties}
      aria-label={kind === "visit" ? `${firstName(person)} is at your desk` : `Talking to ${firstName(person)}`}
      tabIndex={-1}
    >
      <header>
        <strong>{PEOPLE[person].name}{talk.topic && " · "+game.missions[talk.topic]?.ticket.number}</strong>
        <span>{PEOPLE[person].role}{kind === "visit" && ", at your desk"}</span>
        {canChoose && <span className={styles.keys}>Press {choices.length > 3 ? "1, 2, 3 or 4" : choices.length > 2 ? "1, 2 or 3" : choices.length > 1 ? "1 or 2" : "1"}, or click</span>}
      </header>
      <div className={styles.lines} aria-live="polite">
        {said.slice(-LINES_SHOWN).map(({ who, text, at }) => (
          <p key={at} data-who={who}>{who === "player" && <span>You: </span>}{text}</p>
        ))}
      </div>
      {!isEnding && <div className={styles.answers}>
        {canChoose ? choices.map(({ text }, index) => (
          <button key={text} type="button" onClick={() => choose({ game, own }, index)}>
            <kbd aria-hidden="true">{index + 1}</kbd>{text}
          </button>
        )) : <span className={styles.speaking} aria-hidden="true"><i /><i /><i /></span>}
      </div>}
    </section>
  );
}

export function Visit() {
  const [{ talk }] = useOwnData<PeopleState>("people-and-time");
  const free = useGameState((state) => STAGES[state.story.stage].free);
  return free && talk && !talk.away ? <TalkPanel key={`${talk.kind} ${talk.person} ${talk.lines[0]?.at}`} talk={talk} /> : null;
}
