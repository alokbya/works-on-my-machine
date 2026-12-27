// Puts the parts on the screen and shows the clock and the pause button.

import { Component, type ReactNode } from "react";
import { useGame, useGameState, useParts } from "../shared/hooks.ts";
import { formatTime } from "../shared/time.ts";

export const NEW_DAY_QUESTION = "Start the day again? This deletes your saved progress.";

/** If one part crashes, the rest of the game stays on the screen and the save stays as it is. */
class Guard extends Component<{ readonly name: string; readonly children: ReactNode }, { readonly failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed
      ? <p role="alert">{this.props.name} stopped working. Your progress is saved: reload the page to go on.</p>
      : this.props.children;
  }
}

function TopBar({ onNewDay, saved }: ShellProps) {
  const game = useGame();
  const time = useGameState((state) => formatTime(state.clock.minutes));
  const day = useGameState((state) => state.clock.day);
  const paused = useGameState((state) => state.clock.paused);
  return (
    <header>
      <span className="title">Works on My Machine</span>
      <time data-testid="clock">{day === "tuesday" ? "Tuesday" : "Wednesday"}, {time}</time>
      <button type="button" onClick={() => game.send({ type: paused ? "clock/resumed" : "clock/paused" })}>
        {paused ? "Continue" : "Pause"}
      </button>
      {/* In the bar and not below it, so that nothing in the game moves when the player pauses. */}
      {paused && <p role="status">Paused. The clock is not running.</p>}
      <button
        type="button"
        className="new-day"
        onClick={() => {
          if (confirm(NEW_DAY_QUESTION)) {
            onNewDay();
          }
        }}
      >
        Start a new day
      </button>
      {!saved && <p role="alert">Your browser is not saving the game. Your progress will be lost when you close this page.</p>}
    </header>
  );
}

function InHands() {
  const game = useGame();
  const { inventedWeb, peopleAndTime, phoneGame } = useParts();
  const holding = useGameState((state) => state.player.holding);
  const paused = useGameState((state) => state.clock.paused);
  const bestScore = useGameState((state) => state.phone.bestScore);
  const putDown = () => game.send({ type: "player/put-down" });
  switch (holding) {
    case "notebook":
      return <Guard name="The notebook"><inventedWeb.Notebook onClose={putDown} /></Guard>;
    case "duck":
      return <Guard name="The duck"><peopleAndTime.Duck onClose={putDown} /></Guard>;
    case "phone":
      return (
        <Guard name="The phone">
          <phoneGame.PhoneGame
            paused={paused}
            bestScore={bestScore}
            onFinished={(score) => game.send({ type: "phone/game-finished", score })}
            onClose={putDown}
          />
        </Guard>
      );
    case null:
      return null;
  }
}

interface ShellProps {
  readonly onNewDay: () => void;
  /** False when the browser refused the last save. */
  readonly saved: boolean;
}

export function Shell(props: ShellProps) {
  const { computer, office, peopleAndTime, story } = useParts();
  const paused = useGameState((state) => state.clock.paused);
  return (
    <>
      <TopBar {...props} />
      {/*
        Each layer covers the whole view, and a later one lies on top. Clicks go through its empty areas.
        A paused game stays on the screen, but nothing in it reacts to the mouse or the keyboard.
      */}
      <main className="layers" inert={paused}>
        <div>
          <Guard name="The office">
            <office.Office screen={<Guard name="The computer"><computer.Screen /></Guard>} />
          </Guard>
        </div>
        <div><InHands /></div>
        <div>
          <Guard name="Coworkers">
            <peopleAndTime.Visit />
            <peopleAndTime.Thought />
          </Guard>
        </div>
        <div><Guard name="The story"><story.Scene /></Guard></div>
      </main>
    </>
  );
}
