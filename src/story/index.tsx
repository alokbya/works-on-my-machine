import { useGame, useGameState } from "../shared/hooks.ts";
import type { GameEvent } from "../shared/events.ts";
import { MISSION_IDS } from "../shared/missions.ts";
import type { Game, StoryPart } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { Placeholder } from "../shared/Placeholder.tsx";
import { canLeaveOffice } from "../shared/state.ts";
import { type Stage, STAGES } from "../shared/story.ts";

const leave = { label: "Leave", event: { type: "story/left-office" } } as const;

/** One button for each thing that moves the story on, so that the empty game can go through the whole day. */
const steps: Partial<Record<Stage, readonly { readonly label: string; readonly event: GameEvent }[]>> = {
  "commute": [{ label: "Arrive at the desk", event: { type: "story/commute-finished" } }],
  "signature": [{ label: "Sign as Alex", event: { type: "story/signature-created", name: "Alex", pronouns: THEY } }],
  "first-standup": [
    { label: "Introduce yourself", event: { type: "story/introduction-chosen", introduction: "modest" } },
  ],
  "five-pm": [
    { label: "Stay late", event: { type: "story/stayed-late" } },
    leave,
  ],
  "late": [leave],
  "final-standup": [{ label: "Give the update", event: { type: "story/update-given", update: "straightforward" } }],
};

function Scene() {
  const game = useGame();
  const stage = useGameState((state) => state.story.stage);
  const canLeave = useGameState(canLeaveOffice);
  const choices = steps[stage] ?? (canLeave ? [leave] : undefined);
  return choices && (
    <Placeholder name={`Scene "${stage}"`}>
      {choices.map(({ label, event }) => (
        <button key={label} type="button" onClick={() => game.send(event)}>{label}</button>
      ))}
    </Placeholder>
  );
}

/** The order of the missions in its simplest form, so that the other folders have a mission to work with. */
function startNextMission(game: Game): void {
  const { missions, story: { stage } } = game.getState();
  if (STAGES[stage].free && MISSION_IDS.every((id) => missions[id].status !== "open")) {
    // A mission that nobody has written yet has no ticket, so it cannot start.
    const next = MISSION_IDS.find((id) => missions[id].status === "waiting" && game.missions[id]);
    if (next) {
      game.send({ type: "mission/started", mission: next });
    }
  }
}

export const story: StoryPart<null> = {
  id: "story",
  stateVersion: 1,
  newState: () => null,
  start(game) {
    game.listen(({ type }) => {
      if (type === "story/stage-entered" || type === "mission/ticket-closed") {
        startNextMission(game);
      }
    });
  },
  Scene,
};
