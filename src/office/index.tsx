import { useGame, useGameState } from "../shared/hooks.ts";
import type { Place } from "../shared/office.ts";
import type { OfficePart, OfficeProps } from "../shared/parts.ts";
import { Placeholder } from "../shared/Placeholder.tsx";
import { STAGES } from "../shared/story.ts";

const destinations: readonly (readonly [Place, string])[] = [
  ["desk", "Go to the desk"],
  ["coffee-machine", "Get coffee"],
  ["window-loop", "Walk past the windows"],
  ["bathroom-stall", "Go to the bathroom"],
];

function Office({ screen }: OfficeProps) {
  const game = useGame();
  const { place, view, holding } = useGameState((state) => state.player);
  const free = useGameState((state) => STAGES[state.story.stage].free);
  return (
    <Placeholder name="Office">
      <p>You are here: <output data-testid="place">{place}</output></p>
      {free && destinations.map(([destination, label]) => (
        <button key={destination} type="button" onClick={() => game.send({ type: "player/moved-to", place: destination })}>
          {label}
        </button>
      ))}
      {free && place === "bathroom-stall" && !holding && (
        <button type="button" onClick={() => game.send({ type: "player/picked-up", item: "phone" })}>Take out the phone</button>
      )}
      {free && place === "desk" && !holding && (
        <button type="button" onClick={() => game.send({ type: "player/picked-up", item: "notebook" })}>Open the notebook</button>
      )}
      {place === "desk" && view === "monitor" && screen}
    </Placeholder>
  );
}

export const office: OfficePart<null> = { id: "office", stateVersion: 1, newState: () => null, Office };
