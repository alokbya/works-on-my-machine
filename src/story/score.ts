// The final score (STU-3): tickets up to 60 points, the team's opinion up to 25, the update up to 15.
//
//   tickets  60 × closed tickets / all tickets
//   opinion  25 × opinion / 100
//   update   straightforward                       15 − 3 for each unfinished ticket
//            roundabout, everything done            5   the player hid finished work
//            roundabout, the team likes the player 10   nobody asks
//            roundabout, the team does not          0   Diane asks
//
// After the confident introduction, each unfinished ticket costs 2 points more, whatever the update is.
// No part of the score goes below 0.

import type { Mission } from "../shared/formats/mission.ts";
import type { MissionId } from "../shared/missions.ts";
import type { GameState } from "../shared/state.ts";
import type { Introduction, Score, Update } from "../shared/story.ts";

export const MOST_POINTS: Score = { tickets: 60, opinion: 25, update: 15 };

/** From here on, the team likes the player enough to let a vague update pass. The opinion starts at 50. */
export const HIGH_OPINION = 60;

const FOR_EACH_UNFINISHED = 3;
const MORE_AFTER_CONFIDENT = 2;
const VAGUE_BUT_LIKED = 10;
const VAGUE_BUT_DONE = 5;

export interface DayResult {
  readonly closed: number;
  /** The tickets in the game: three, or fewer until every mission is written. */
  readonly total: number;
  /** From 0 to 100. */
  readonly opinion: number;
  readonly introduction: Introduction | null;
}

/** The results in the table in section 8 of INTENT.md. */
export type Outcome =
  | "clear" // straightforward
  | "gets-by" // roundabout, with a high opinion
  | "falls-apart" // roundabout, with a low opinion
  | "undersold"; // roundabout, although every ticket was done

/** The missions of the day, in their order. */
export const writtenMissions = (missions: Readonly<Partial<Record<MissionId, Mission>>>): MissionId[] => Object.keys(missions) as MissionId[];

export function resultOf(state: GameState, missions: Readonly<Partial<Record<MissionId, Mission>>>): DayResult {
  const written = writtenMissions(missions);
  return {
    closed: written.filter((id) => state.missions[id].status === "closed").length,
    total: written.length,
    opinion: state.people.opinion,
    introduction: state.story.introduction,
  };
}

export const isLiked = ({ opinion }: DayResult): boolean => opinion >= HIGH_OPINION;

export function outcomeOf(result: DayResult, update: Update): Outcome {
  if (update === "straightforward") {
    return "clear";
  }
  if (result.closed === result.total) {
    return "undersold";
  }
  return isLiked(result) ? "gets-by" : "falls-apart";
}

function updatePoints(result: DayResult, update: Update): number {
  const unfinished = result.total - result.closed;
  const extra = result.introduction === "confident" ? MORE_AFTER_CONFIDENT * unfinished : 0;
  switch (outcomeOf(result, update)) {
    case "clear":
      return Math.max(0, MOST_POINTS.update - FOR_EACH_UNFINISHED * unfinished - extra);
    case "gets-by":
      return Math.max(0, VAGUE_BUT_LIKED - extra);
    case "falls-apart":
      return 0;
    case "undersold":
      return VAGUE_BUT_DONE;
  }
}

export function scoreOf(result: DayResult, update: Update): Score {
  return {
    tickets: result.total === 0 ? 0 : Math.round(MOST_POINTS.tickets * result.closed / result.total),
    opinion: Math.round(MOST_POINTS.opinion * result.opinion / 100),
    update: updatePoints(result, update),
  };
}

export const totalOf = ({ tickets, opinion, update }: Score): number => tickets + opinion + update;
