import type { PeopleAndTimePart } from "../shared/parts.ts";
import { Chat } from "./Chat.tsx";
import { runDay } from "./day.ts";
import { Duck } from "./Duck.tsx";
import { newPeopleState, type PeopleState } from "./state.ts";
import { Thought } from "./Thought.tsx";
import { Visit } from "./Visit.tsx";

export const peopleAndTime: PeopleAndTimePart<PeopleState> = {
  id: "people-and-time",
  stateVersion: 2,
  newState: newPeopleState,
  start: runDay,
  Chat,
  Visit,
  Thought,
  Duck,
};
