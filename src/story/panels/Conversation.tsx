// The panel at the bottom of the view where people speak. Office keeps the bottom third of the view free for it.

import { type ReactNode, useRef } from "react";
import { useGameState, useOwnData } from "../../shared/hooks.ts";
import { PEOPLE } from "../../shared/people.ts";
import { writeAbout } from "../../shared/player-text.ts";
import type { Line } from "../conversations.ts";
import { belongsToControl, isGoOnKey, useFocus, useFreeMouse, useKeys } from "../keys.ts";
import type { StoryState } from "../state.ts";
import styles from "./Conversation.module.css";
import { colorOf, Portrait } from "./Portrait.tsx";

export function Panel({ label, wide = false, children }: { readonly label: string; readonly wide?: boolean; readonly children: ReactNode }) {
  useFreeMouse();
  return <section className={styles.panel} data-wide={wide} aria-label={label}>{children}</section>;
}

interface ConversationProps {
  /** Unique, because the save remembers the line by it. */
  readonly id: string;
  readonly label: string;
  readonly lines: readonly Line[];
  /** The text on the button of the last line. */
  readonly last: string;
  readonly onEnd: () => void;
}

/** Shows one line at a time. A reload returns to the same line. */
export function Conversation({ id, label, lines, last, onEnd }: ConversationProps) {
  const [own, { getState, setState }] = useOwnData<StoryState>("story");
  const player = useGameState((state) => state.player);
  const button = useRef<HTMLButtonElement>(null);
  const position = own.spoken.conversation === id ? Math.min(own.spoken.line, lines.length - 1) : 0;
  const line = lines[position]!;
  const isLast = position === lines.length - 1;

  function goOn(): void {
    if (isLast) {
      onEnd();
    } else {
      setState({ ...getState(), spoken: { conversation: id, line: position + 1 } });
    }
  }

  useFocus(button);
  useKeys((event) => {
    if (!isGoOnKey(event)) {
      return false;
    }
    if (event.repeat) {
      return true; // A key that stays down does not run through the whole conversation.
    }
    // The button hears its own keys. This is for a player who clicked somewhere else.
    if (belongsToControl(event)) {
      return false;
    }
    goOn();
    return true;
  });

  const name = line.speaker && (line.speaker === "player" ? player.fullName : PEOPLE[line.speaker].name);
  const role = line.speaker && (line.speaker === "player" ? "You" : PEOPLE[line.speaker].role);
  return (
    <Panel label={label}>
      <div className={styles.conversation}>
        {line.speaker && <Portrait speaker={line.speaker} />}
        <div className={styles.speech} aria-live="polite">
          {line.speaker && (
            <p className={styles.speaker}>
              <strong style={{ color: colorOf(line.speaker) }}>{name}</strong> <span>{role}</span>
            </p>
          )}
          <p key={position} className={line.speaker ? styles.line : styles.narration}>{writeAbout(player, line.text)}</p>
        </div>
      </div>
      <footer className={styles.footer}>
        <span className={styles.progress} aria-hidden="true">
          {lines.map((_, index) => <i key={index} data-said={index <= position} />)}
        </span>
        <button ref={button} type="button" className={styles.next} onClick={goOn}>
          {isLast ? last : "Next"} <kbd>Space</kbd>
        </button>
      </footer>
    </Panel>
  );
}

export interface Choice<Id extends string> {
  readonly id: Id;
  readonly manner: string;
  readonly text: string;
}

interface ChoicesProps<Id extends string> {
  readonly label: string;
  readonly choices: readonly Choice<Id>[];
  readonly onChoose: (id: Id) => void;
}

/** What the player can say. No choice has the focus at first, so that a key from the last line cannot pick one. */
export function Choices<Id extends string>({ label, choices, onChoose }: ChoicesProps<Id>) {
  const list = useRef<HTMLDivElement>(null);
  useFocus(list);
  useKeys((event) => {
    const choice = belongsToControl(event, "text") ? undefined : choices[Number(event.key) - 1];
    if (choice) {
      onChoose(choice.id);
    }
    return choice !== undefined;
  });
  return (
    <div ref={list} className={styles.choices} role="group" aria-label={label} tabIndex={-1}>
      {choices.map(({ id, manner, text }, index) => (
        <button key={id} type="button" onClick={() => onChoose(id)}>
          <span className={styles.manner}><kbd>{index + 1}</kbd> {manner}</span>
          <span className={styles.quote}>“{text}”</span>
        </button>
      ))}
    </div>
  );
}
