// The idea that a break gives the character (BRK-1). It appears above the view for a while. Deskside keeps the hints
// under "Notes to self", so nobody has to remember them.

import { useGame, useGameState, useOwnData } from "../shared/hooks.ts";
import { STAGES } from "../shared/story.ts";
import { change, type PeopleState } from "./state.ts";
import styles from "./Thought.module.css";

export function Thought() {
  const game = useGame();
  const [{ thought }, own] = useOwnData<PeopleState>("people-and-time");
  const visible = useGameState(({ clock, story }) => thought !== null && clock.minutes < thought.until && STAGES[story.stage].free);
  if (!thought || !visible) {
    return null;
  }
  return (
    <aside className={styles.thought} role="status" aria-label="Your thought">
      <p>{thought.text}</p>
      <button type="button" aria-label="Stop thinking about it" onClick={() => change({ game, own }, { thought: null })}>×</button>
    </aside>
  );
}
