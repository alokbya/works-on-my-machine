// The shapes of everything that coworkers say. All texts may use the placeholders of src/shared/player-text.ts.

import type { MissionId } from "../../shared/missions.ts";
import type { PersonId } from "../../shared/people.ts";
import type { StoryMinutes } from "../../shared/time.ts";

/** One of the three short replies to a chat message (PPL-1). */
export interface Reply {
  readonly text: string;
  /** How the reply changes the team's opinion. */
  readonly opinion: number;
  /** PPL-5: Marcus sends a clue. */
  readonly stuck?: true;
  /** The player says that the work is nearly done. Diane remembers. */
  readonly promise?: true;
  /** What the coworker writes back. */
  readonly answer?: string;
}

export type Replies = readonly [Reply, Reply, Reply];

/** A question from Diane about the work. It suits every mission. */
export interface CheckIn {
  readonly id: string;
  readonly text: string;
  readonly replies: Replies;
}

/** A message that nobody has to answer. */
export interface Chatter {
  readonly id: string;
  readonly from: PersonId;
  readonly text: string;
  /** The part of the day in which the message makes sense. */
  readonly between?: readonly [StoryMinutes, StoryMinutes];
  /** Useful by accident: it holds a real clue for this mission, and arrives only after the player has seen its problem. */
  readonly mission?: MissionId;
  readonly replies?: Replies;
}

/** One thing that the player can say in a conversation. */
export interface Choice {
  readonly invite?: true;
  readonly text: string;
  readonly opinion: number;
  readonly answer: string;
  readonly stuck?: true;
  /** PPL-6: Marcus sends a command. */
  readonly command?: true;
}

export interface Round {
  readonly ask: string;
  readonly choices: readonly [Choice, Choice, Choice];
}

/** What Diane talks about at the player's desk: two questions, or one if the player says "I'm stuck". */
export interface VisitTopic {
  readonly id: string;
  readonly rounds: readonly [Round, Round];
}

/** A coworker who comes by without a reason. Only after the joking introduction. */
export interface DropIn extends Round {
  readonly id: string;
  readonly person: PersonId;
}

export const at = (hour: number, minute = 0): StoryMinutes => hour * 60 + minute;
