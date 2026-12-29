// The missions and how far the player is. A mission's content comes from its files: docs/mission-format.md.

export const MISSION_IDS = ["mission-1", "mission-2", "mission-3", "mission-4", "mission-5", "mission-6", "mission-7"] as const;
export type MissionId = (typeof MISSION_IDS)[number];

/** A day has one mission of each difficulty, from easy to hard. The player never sees a number. */
export const DIFFICULTIES = [1, 2, 3] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Every day had these three, until there were others to choose from. */
export const FIRST_MISSIONS: readonly MissionId[] = ["mission-1", "mission-2", "mission-3"];

export const HINTS_PER_MISSION = 3;

/**
 * Names for the answers that the web pages lead to: the web pages and the missions refer to the same answers. A mission may
 * have more answers than these.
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
  "mission-4": [
    "fix",
    "pasted-fraction", // from 0 to 1, and not from 0 to 100
    "cast-too-late", // (decimal) around the finished division
    "whole-numbers", // multiplies first, and still divides whole numbers
  ],
  "mission-5": [
    "fix",
    "pasted-fixed-dates", // copied from a library, with its dates typed into the query
    "left-join-only", // WHERE throws the customers out again
    "or-is-null", // forgets customers with transactions in other months
  ],
  "mission-6": [
    "fix",
    "pasted-without-cast", // copied from an invoice, whose rate is already a decimal
    "only-away-from-zero", // rounds a double that is already too small
    "only-decimal", // rounds half a cent to the even neighbor
  ],
  "mission-7": [
    "fix",
    "pasted-postage", // copied from a question about parcels, with the names unchanged
    "renamed", // the old names became From, with the same numbers
    "one-dollar-later", // the next number after 1000 is 1001, as for shoe sizes
    "otherwise-as-the-end", // a last rung with a special value, from version 1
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
  /** PC-11: a pull request for this ticket waits for its review, its merge or the test site. */
  readonly inReview?: boolean;
  /** PC-11: its pull request is open, or merged and not on the test site yet. Missing on days from before this was counted. */
  readonly hasRequest?: boolean;
  /**
   * PC-11: the player closed the ticket before the merge. The ticket system shows it as closed, but `status` stays "open",
   * because it counts only when the test site has the merged code and that solves it.
   */
  readonly closedEarly?: boolean;
  /** The code on the test site is right, and only the test that the ticket asks for is missing. `solved` is false then. */
  readonly untested?: boolean;
}

/** Whether the player can close the ticket although the test site does not solve it yet. */
export const canCloseEarly = ({ status, closedEarly, hasRequest, inReview }: MissionProgress): boolean =>
  status === "open" && !closedEarly && (hasRequest ?? inReview ?? false);

/** What the ticket system says. */
export const describeStatus = ({ status, closedEarly, inReview }: MissionProgress): "Closed" | "In review" | "Open" =>
  status === "closed" || closedEarly ? "Closed" : inReview ? "In review" : "Open";
