import { useGameState } from "../shared/hooks.ts";
import type { StoryPart } from "../shared/parts.ts";
import { canLeaveOffice } from "../shared/state.ts";
import { Commute } from "./commute/Commute.tsx";
import { runTheDay } from "./day.ts";
import { FivePm, GoHome } from "./panels/FivePm.tsx";
import { ScoreScreen } from "./panels/ScoreScreen.tsx";
import { Signature } from "./panels/Signature.tsx";
import { FinalStandup, FirstStandup } from "./panels/Standups.tsx";
import { newStoryState, type StoryState } from "./state.ts";

function Scene() {
  const stage = useGameState((state) => state.story.stage);
  const canLeave = useGameState(canLeaveOffice);
  switch (stage) {
    case "commute":
      return <Commute />;
    case "signature":
      return <Signature />;
    case "first-standup":
      return <FirstStandup />;
    case "work":
    case "late":
      return canLeave ? <GoHome /> : null;
    case "five-pm":
      return <FivePm />;
    case "final-standup":
      return <FinalStandup />;
    case "score":
      return <ScoreScreen />;
  }
}

export const story: StoryPart<StoryState> = {
  id: "story",
  stateVersion: 2,
  newState: newStoryState,
  start: runTheDay,
  Scene,
};
