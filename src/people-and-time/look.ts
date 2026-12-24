// What the chat and the conversations at the desk have in common.

import type { Whereabouts } from "../shared/office.ts";
import { PEOPLE, type PersonId } from "../shared/people.ts";
import type { StoryMinutes } from "../shared/time.ts";

export const COLORS: Readonly<Record<PersonId, string>> = {
  diane: "#8c3b5e",
  marcus: "#2f5d62",
  gwen: "#a3560f",
  sam: "#4d6b3c",
};

/** "Diane Kowalski" is "Diane" to everyone. */
export const firstName = (person: PersonId): string => PEOPLE[person].name.split(" ")[0]!;

export interface Presence {
  readonly text: string;
  readonly kind: "here" | "away" | "offline";
}

/** The light next to a name in Deskside. A coworker who is away may be on the way to the player. */
export function presenceOf({ place, arrivesAt }: Whereabouts, at: StoryMinutes): Presence {
  if (place === "gone-home") {
    return { text: "Gone home", kind: "offline" };
  }
  return place === "own-desk" && at >= arrivesAt ? { text: "Available", kind: "here" } : { text: "Away from desk", kind: "away" };
}

export function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}
