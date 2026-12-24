// The stages of the day (section 3 of INTENT.md) and what each stage allows.

import type { PersonPlace, Place } from "./office.ts";

export const STAGE_IDS = [
  "commute", // bike ride, bike lock, elevator (DAY-1)
  "signature", // the player writes an email signature (DAY-3)
  "first-standup", // the player introduces themself (STU-1)
  "work", // missions 1 to 3
  "five-pm", // stay late or leave (DAY-8)
  "late", // the player stayed (DAY-9)
  "final-standup", // Wednesday morning's update (STU-2)
  "score", // STU-3
] as const;
export type Stage = (typeof STAGE_IDS)[number];

export type Introduction = "confident" | "modest" | "joking";
export type Update = "straightforward" | "roundabout";

/** STU-3: tickets up to 60 points, team opinion up to 25, the update up to 15. */
export interface Score {
  readonly tickets: number;
  readonly opinion: number;
  readonly update: number;
}

export interface StageRules {
  readonly clockRuns: boolean;
  /** Whether the player may walk around and use the computer. False until the first standup ends (DAY-5). */
  readonly free: boolean;
  /** Where the player and the coworkers are when the stage starts. Left out: they stay where they were. */
  readonly player?: Place;
  readonly coworkers?: PersonPlace;
}

export const STAGES: Readonly<Record<Stage, StageRules>> = {
  "commute": { clockRuns: false, free: false, player: "outside", coworkers: "own-desk" },
  "signature": { clockRuns: true, free: false, player: "desk" },
  "first-standup": { clockRuns: true, free: false, player: "standup-area", coworkers: "standup-area" },
  "work": { clockRuns: true, free: true, coworkers: "own-desk" },
  "five-pm": { clockRuns: false, free: false },
  "late": { clockRuns: true, free: true, coworkers: "gone-home" },
  "final-standup": { clockRuns: false, free: false, player: "standup-area", coworkers: "standup-area" },
  "score": { clockRuns: false, free: false },
};
