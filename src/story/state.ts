// What Story remembers for itself, so that a reload returns the player to the same second of the commute, the same
// letter of the signature and the same line of a conversation.

import type { MissionId } from "../shared/missions.ts";
import type { Pronouns } from "../shared/people.ts";
import type { Introduction } from "../shared/story.ts";
import type { StoryMinutes } from "../shared/time.ts";

export type PronounChoice = "she" | "he" | "they" | "custom";

export interface SignatureDraft {
  /** The full name. */
  readonly name: string;
  /** What coworkers should say. Blank, or missing in a day from an earlier version: the first of the player's names. */
  readonly preferred?: string;
  /** Null: left blank, which means they/them (DAY-4). */
  readonly choice: PronounChoice | null;
  readonly custom: Pronouns;
}

/** What really happened on Tuesday, for the recap at the final standup. */
export interface DayFacts {
  /** When the player went home. Null while the day is not over. */
  readonly leftAt: StoryMinutes | null;
  readonly builds: number;
  readonly failedBuilds: number;
  readonly searches: number;
  readonly breaks: number;
  readonly visits: number;
}

/** What Marcus did with the pull requests that were still open when the player went home (PC-11). */
export interface Morning {
  /** The tickets of the ones that he merged. Null: a change without a ticket. */
  readonly merged: readonly (MissionId | null)[];
  /** Why the others are still open. */
  readonly left: readonly ("build" | "conflict" | "no time")[];
  /** The tickets that the player had closed before the merge, and that are open again. */
  readonly reopened?: readonly MissionId[];
}

export interface StoryState {
  readonly commuteMs: number;
  readonly signature: SignatureDraft;
  /** The introduction that the player has said, while the team still reacts to it. The standup ends after that. */
  readonly saying: Introduction | null;
  /** The line on the screen. A different conversation starts at its first line. */
  readonly spoken: { readonly conversation: string; readonly line: number };
  readonly facts: DayFacts;
  /** Missing until he is done. The final standup waits for it. */
  readonly morning?: Morning;
}

export const newStoryState = (): StoryState => ({
  commuteMs: 0,
  signature: { name: "", choice: null, custom: { subject: "", object: "", possessive: "", verbs: "singular" } },
  saying: null,
  spoken: { conversation: "", line: 0 },
  facts: { leftAt: null, builds: 0, failedBuilds: 0, searches: 0, breaks: 0, visits: 0 },
});

