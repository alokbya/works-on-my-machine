// Places on the office floor, and what the player is doing there. The Office folder decides what they look like.

export const PLACE_IDS = [
  "outside", // the commute
  "desk",
  "walking", // anywhere on the floor that is not one of the other places
  "standup-area",
  "coffee-machine",
  "window-loop",
  "bathroom-stall",
] as const;
export type Place = (typeof PLACE_IDS)[number];

/** At the desk, the player looks at the monitor or around the room (OFF-1, PPL-2). */
export type View = "monitor" | "room";

/**
 * Something that has the player's whole attention: the phone (OFF-6), the training notebook (OFF-7), or the rubber duck
 * on the desk (OFF-8). The duck stays where it is, and the player bends down to it.
 */
export type HandheldItem = "phone" | "notebook" | "duck";

/** What the phone shows: *Pigeon Commute* (OFF-6), or the music player (OFF-9). */
export type PhoneApp = "pigeon" | "music";

export type BreakKind = "coffee" | "window-loop" | "bathroom";

export type PersonPlace = "own-desk" | "player-desk" | "standup-area" | "coffee-machine" | "gone-home";

/** Where a coworker is. While the story's time is before `arrivesAt`, that person is still on the way. */
export interface Whereabouts {
  readonly place: PersonPlace;
  readonly from: PersonPlace;
  readonly arrivesAt: number;
}
