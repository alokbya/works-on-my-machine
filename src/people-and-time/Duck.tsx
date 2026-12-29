// The conversation with the rubber duck (OFF-8). Only one of the two says anything.

import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from "react";
import { subject } from "../shared/state.ts";
import { useGame, useGameState, useOwnData } from "../shared/hooks.ts";
import type { DuckProps } from "../shared/parts.ts";
import { explain, isReady, LONGEST_SENTENCE } from "./rubber-duck.ts";
import styles from "./Duck.module.css";
import type { PeopleState } from "./state.ts";
import talk from "./Visit.module.css";

/** Older lines disappear, so that the duck stays visible above the panel. */
const LINES_SHOWN = 4;

export function Duck({ onClose }: DuckProps) {
  const game = useGame();
  const [{ duck }, own] = useOwnData<PeopleState>("people-and-time");
  const minutes = useGameState((state) => state.clock.minutes);
  const paused = useGameState((state) => state.clock.paused);
  const [sentence, setSentence] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [id] = useState(()=>duck?.topic ?? subject(game.getState()));
  const lines = duck?.lines ?? [];
  const last = lines.findLast(line=>line.who==="player");
  const question = duck?.questions[0];
  const ready = !duck || isReady(duck, minutes);
  const finished = !question && ready;

  useEffect(() => {
    // Also after a pause, because a paused page gives up the focus.
    if (!paused) {
      (finished ? back : field).current?.focus({ preventScroll: true });
    }
  }, [paused, finished]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape" && !event.repeat) {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function say(event: FormEvent): void {
    event.preventDefault();
    if (explain({ game, own }, sentence)) {
      setSentence("");
    }
  }

  return (
    <section className={`${talk.panel} ${styles.duck}`} style={{ "--person": "#f0c02e" } as CSSProperties} aria-label="Talking to the rubber duck">
      <header>
        <strong>Rubber duck {id && game.missions[id]?.ticket.number}</strong>
        {last && id && <button type="button" onClick={()=>{
          game.send({type:"desk/acted",action:{type:"draft",id,text:last.text}});
          onClose();
          game.send({type:"desk/acted",action:{type:"view",section:"notes"}});
        }}>Pin last line</button>}
        <span>Listening, as far as anyone can tell</span>
        <button type="button" className={styles.leave} onClick={onClose}><kbd>Esc</kbd>Leave the duck</button>
      </header>
      <div className={talk.lines} aria-live="polite">
        {lines.map(({ who, text, at }, index) => ({ who, text, at, index })).filter(({ at }) => at <= minutes).slice(-LINES_SHOWN).map(({ who, text, index }) => (
          <p key={index} data-who={who}>{who === "player" && <span>You: </span>}{text}</p>
        ))}
        {!ready && <span className={talk.speaking} aria-hidden="true"><i /><i /><i /></span>}
      </div>
      {question ? (
        <form className={styles.say} onSubmit={say}>
          <label htmlFor="duck-sentence">{question}</label>
          <div>
            <input
              ref={field}
              id="duck-sentence"
              value={sentence}
              maxLength={LONGEST_SENTENCE}
              autoComplete="off"
              placeholder="In your own words"
              onChange={(event) => setSentence(event.target.value)}
            />
            <button type="submit" disabled={!ready}>Say it</button>
          </div>
        </form>
      ) : (
        <div className={styles.say}>
          {finished && <div><button ref={back} type="button" onClick={onClose}>Back to work</button></div>}
        </div>
      )}
    </section>
  );
}
