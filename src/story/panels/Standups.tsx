// Both standups. The player speaks once in each, and the team reacts.

import { useGame, useGameState, useOwnData } from "../../shared/hooks.ts";
import { currentMission, type GameState } from "../../shared/state.ts";
import { answersTo, finalStandup, firstStandup, INTRODUCTIONS, type Progress, reactionsTo, updatesFor } from "../conversations.ts";
import { outcomeOf, resultOf, scoreOf, writtenMissions } from "../score.ts";
import type { StoryState } from "../state.ts";
import { Choices, Conversation, Panel } from "./Conversation.tsx";
import conversationStyles from "./Conversation.module.css";
import { Recap } from "./Recap.tsx";
import styles from "./Recap.module.css";

/** Whether the player has heard everyone and now has to speak. */
function useMyTurn(id: string): readonly [boolean, () => void] {
  const [own, { getState, setState }] = useOwnData<StoryState>("story");
  return [
    own.spoken.conversation === `${id}: my turn`,
    () => setState({ ...getState(), spoken: { conversation: `${id}: my turn`, line: 0 } }),
  ];
}

/** STU-1. The introduction counts when the team has reacted, because that event ends the standup. */
export function FirstStandup() {
  const game = useGame();
  const [{ saying }, own] = useOwnData<StoryState>("story");
  const [myTurn, startMyTurn] = useMyTurn("first standup");
  if (saying) {
    return (
      <Conversation
        key="reactions"
        id="first standup: reactions"
        label="First standup"
        lines={reactionsTo(saying)}
        last="Start working"
        onEnd={() => game.send({ type: "story/introduction-chosen", introduction: saying })}
      />
    );
  }
  if (myTurn) {
    return (
      <Panel label="First standup">
        <p className={conversationStyles.ask}>Everyone looks at you. What do you say?</p>
        <Choices
          label="Your introduction"
          choices={INTRODUCTIONS}
          onChoose={(introduction) => own.setState({ ...own.getState(), saying: introduction })}
        />
      </Panel>
    );
  }
  return (
    <Conversation
      key="opening"
      id="first standup"
      label="First standup"
      lines={firstStandup(writtenMissions(game.missions).length)}
      last="Say something"
      onEnd={startMyTurn}
    />
  );
}

function progressOf(state: GameState, missions: Parameters<typeof resultOf>[1]): Progress {
  const open = currentMission(state);
  const started = writtenMissions(missions).filter((id) => state.missions[id].status === "open").length;
  return { ...resultOf(state, missions), open: open ? state.missions[open] : null, started };
}

/** STU-2. The update counts at once, and the score follows when the team has reacted. */
export function FinalStandup() {
  const game = useGame();
  const [{ facts, morning }] = useOwnData<StoryState>("story");
  const [myTurn, startMyTurn] = useMyTurn("final standup");
  const state = useGameState((current) => current);
  const { update } = state.story;
  const progress = progressOf(state, game.missions);
  if (!morning) { // Builds take a few seconds. Marcus says at the standup what came out.
    return (
      <Panel label="Wednesday morning">
        <p className={conversationStyles.ask}>Wednesday, 8:55 am. The others are getting coffee. Marcus has been here since seven, and he is reading your code.</p>
      </Panel>
    );
  }
  if (update) {
    return (
      <Conversation
        key="answers"
        id="final standup: answers"
        label="Final standup"
        lines={answersTo(progress, update, outcomeOf(progress, update))}
        last="See your score"
        onEnd={() => game.send({ type: "story/score-given", score: scoreOf(progress, update) })}
      />
    );
  }
  if (myTurn) {
    return (
      <Panel label="Final standup" wide>
        <div className={styles.turn}>
          <Recap />
          <div className={styles.answer}>
            <p className={conversationStyles.ask}>That is what happened. What do you say?</p>
            <Choices
              label="Your update"
              choices={updatesFor(progress)}
              onChoose={(chosen) => game.send({ type: "story/update-given", update: chosen })}
            />
          </div>
        </div>
      </Panel>
    );
  }
  return (
    <Conversation
      key="opening"
      id="final standup"
      label="Final standup"
      lines={finalStandup(state, progress, facts, morning)}
      last="Think about yesterday"
      onEnd={startMyTurn}
    />
  );
}
