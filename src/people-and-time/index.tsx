import type { PeopleAndTimePart } from "../shared/parts.ts";
import { Chat } from "./Chat.tsx";
import { runDay } from "./day.ts";
import { Duck } from "./Duck.tsx";
import { newPeopleState, type PeopleState } from "./state.ts";
import { Thought } from "./Thought.tsx";
import { Visit } from "./Visit.tsx";

export const peopleAndTime: PeopleAndTimePart<PeopleState> = {
  id: "people-and-time",
  stateVersion: 3,
  upgrade(version, state) {
    if (version !== 2 || !state || typeof state !== "object" || !("messages" in state) || !Array.isArray(state.messages)) return;
    return { ...state as PeopleState, report: null, invitedAt: null };
  },
  newState: newPeopleState,
  start: runDay,
  Chat,
  Visit,
  Thought,
  Duck,
};
