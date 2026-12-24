// The three missions and how far the player is. A mission's content comes from its files: docs/mission-format.md.

export const MISSION_IDS = ["mission-1", "mission-2", "mission-3"] as const;
export type MissionId = (typeof MISSION_IDS)[number];

export const HINTS_PER_MISSION = 3;

export interface MissionProgress {
  readonly status: "waiting" | "open" | "closed";
  /** BRK-3: no hint appears before the player has seen the problem in the app or the code. */
  readonly problemSeen: boolean;
  /** BRK-2: hints are given in order. 2 means that the first two have been given. */
  readonly hintsGiven: number;
  /** Whether the code on the test site passes the checks that the player cannot see or edit. */
  readonly solved: boolean;
}
