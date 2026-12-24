import type { PeopleAndTimePart } from "../shared/parts.ts";
import { Placeholder } from "../shared/Placeholder.tsx";

export const peopleAndTime: PeopleAndTimePart<null> = {
  id: "people-and-time",
  stateVersion: 1,
  newState: () => null,
  Chat: () => <Placeholder name="Deskside" />,
  Visit: () => null,
  Thought: () => null,
};
