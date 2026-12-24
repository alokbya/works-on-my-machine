import { useGame, useGameState } from "../shared/hooks.ts";
import type { GameEvent } from "../shared/events.ts";
import type { StoryPart } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { Placeholder } from "../shared/Placeholder.tsx";
import { canLeaveOffice } from "../shared/state.ts";
import type { Stage } from "../shared/story.ts";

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

export const story: StoryPart<null> = { id: "story", stateVersion: 1, newState: () => null, Scene };
