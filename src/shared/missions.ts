// The three missions and how far the player is. A mission's content comes from its files: docs/mission-format.md.

export const MISSION_IDS = ["mission-1", "mission-2", "mission-3"] as const;
export type MissionId = (typeof MISSION_IDS)[number];

export const HINTS_PER_MISSION = 3;

/**
 * Names for the answers in section 6 of INTENT.md, agreed in advance: the web pages and the missions refer to the same
 * answers, and different sessions write them. A mission may have more answers than these.
 */
export const ANSWER_IDS: Readonly<Record<MissionId, readonly string[]>> = {
  "mission-1": [
    "fix",
    "pasted-na", // shows "N/A"
    "default-value", // GetValueOrDefault()
  ],
  "mission-2": [
    "fix",
    "pasted-unrenamed", // copied from an online shop, with the names unchanged
    "last-minute", // adds 23 hours and 59 minutes
    "first-of-next-month", // <= monthEnd.AddDays(1)
  ],
  "mission-3": [
    "fix",
    "pasted-without-type", // copied JavaScript, before the TypeScript type is added
    "crash-never-contacted", // crashes for customers who were never contacted
  ],
};

export const isMissionId = (id: string): id is MissionId => (MISSION_IDS as readonly string[]).includes(id);

export interface MissionProgress {
  readonly status: "waiting" | "open" | "closed";
  /** BRK-3: no hint appears before the player has seen the problem in the app or the code. */
  readonly problemSeen: boolean;
  /** BRK-2: hints are given in order. 2 means that the first two have been given. */
  readonly hintsGiven: number;
  /** Whether the code on the test site passes the checks that the player cannot see or edit. */
  readonly solved: boolean;
}
