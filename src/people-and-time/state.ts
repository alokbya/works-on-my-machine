// This folder's own data. It is saved with the game, so a reload continues in the middle of a visit or a sentence.
// All times are story time, so nothing moves while the game is paused.

import type { BuildOutcome, ReviewKind, ReviewRemark } from "../shared/computer.ts";
import type { MissionId, MissionProgress } from "../shared/missions.ts";
import type { Place } from "../shared/office.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { PersonId } from "../shared/people.ts";
import { writeAbout } from "../shared/player-text.ts";
import { clockPace, currentMission } from "../shared/state.ts";
import { STAGES } from "../shared/story.ts";
import type { StoryMinutes } from "../shared/time.ts";
import type { Choice, Replies, Reply, Round } from "./words/types.ts";

/** One conversation per coworker, and the player's own notes: the ideas from breaks. */
export type ConversationId = PersonId | "notes";

export interface ChatMessage {
  readonly id: string;
  readonly conversation: ConversationId;
  readonly from: PersonId | "player";
  readonly at: StoryMinutes;
  readonly text: string;
  readonly read: boolean;
  /** What the player can still answer. Empty for most messages, and after a reply. */
  readonly replies: readonly Reply[];
  /** What happened to a question that was not answered in the chat. */
  readonly note?: string;
}

/** A message that is waiting for its moment. */
export interface PlannedMessage {
  readonly kind: "answer" | "clue" | "mission" | "reaction" | "review" | "unmerged" | "late";
  readonly from: PersonId;
  readonly text: string;
  /** The earliest moment. A mission's message may come later, because messages keep their distance from each other. */
  readonly due: StoryMinutes;
  readonly mission: MissionId | null;
  /** PPL-4: the message really helps, so it is never left out while its ticket is open. */
  readonly useful: boolean;
  readonly replies: readonly Reply[];
  readonly needsTicket?: boolean;
  /** PC-14: the coworker's pull request that opens when this message arrives. */
  readonly opens?: string;
}

export interface Line {
  readonly who: "coworker" | "player";
  readonly text: string;
  /** The line appears at this moment. */
  readonly at: StoryMinutes;
}

/** Someone talks to the player in person: at the player's desk ("visit"), or after the player walked up to them. */
export interface Talk {
  readonly topic?: MissionId;
  readonly kind: "visit" | "walk-up";
  readonly person: PersonId;
  /** Where the player was when it began. */
  readonly place: Place;
  /** The player walked away in the middle of a visit. The visitor waits, and the panel is gone until the player is back. */
  readonly away: boolean;
  readonly lines: readonly Line[];
  /** Empty when everything has been said. */
  readonly choices: readonly Choice[];
  /** The moment when the player can choose, or when the talk ends because there is nothing left to choose. */
  readonly readyAt: StoryMinutes;
  /** What the coworker asks after this choice. */
  readonly next: Round | null;
}

/** One line of the talk with the rubber duck (OFF-8). "story" describes the duck, which says nothing itself. */
export interface DuckLine {
  readonly who: "player" | "story" | "thought";
  readonly text: string;
  /** The line appears at this moment. */
  readonly at: StoryMinutes;
}

/** What the player has done since the open ticket arrived. */
export interface Work {
  readonly lookedAtData: boolean;
  readonly searched: boolean;
  /** The last thing that happened to the player's code. */
  readonly code: "untouched" | BuildOutcome | "committed" | "on a branch" | "pushed" | "build failed" | "on the test site";
}

/** PC-11: Marcus and one pull request. */
export interface RequestReview {
  readonly number: number;
  /** The ticket that was open when he read it. */
  readonly mission: MissionId | null;
  /** What he asked about, until it is gone. */
  readonly asked: readonly Pick<ReviewRemark, "kind" | "name">[];
  /** What he would do instead, for the player who asks. */
  readonly instead: string;
  /**
   * The change that he wants before he approves. He asks for one at most, so this stays after the answer. Missing when he
   * wants none. `untrue`: the reasons that would be false.
   */
  readonly asksFor?: { readonly kind: ReviewKind; readonly isOpen: boolean; readonly untrue: readonly string[] };
  /** What he is about to write, the next one first. */
  readonly comments: readonly {
    readonly text: string;
    readonly due: StoryMinutes;
    readonly approves?: boolean;
    readonly asksForChange?: boolean;
    readonly file?: string;
    readonly line?: number;
    readonly replies?: readonly string[];
  }[];
}

export interface PeopleState {
  /** For everything that differs from day to day. Saved, so that a reload does not change what happens next. */
  readonly seed: number;

  readonly messages: readonly ChatMessage[];
  /** The conversation that Deskside shows. */
  readonly open: ConversationId;
  readonly planned: readonly PlannedMessage[];
  /** Texts that were used today, and things that happen only once. */
  readonly used: readonly string[];

  readonly workStartedAt: StoryMinutes | null;
  /** The last message or visit. The next one keeps its distance. */
  readonly lastInterruptionAt: StoryMinutes;
  readonly nextChatterAt: StoryMinutes;
  readonly nextDropInAt: StoryMinutes;

  /** Diane's next check-in is due a share of the interval after this moment. The interval depends on the opinion. */
  readonly checkIn: { readonly after: StoryMinutes; readonly share: number; readonly shift: number };
  /** Diane and the player last talked or wrote at this moment. */
  readonly dianeHeardAt: StoryMinutes | null;
  /**
   * Diane's unanswered message, and when she stands up because of it (PPL-2). `excused`: the player's computer was down
   * in the meantime, so the silence costs nothing (PC-6). `mission`: the ticket that she asked about.
   */
  readonly question: { readonly message: string; readonly comesAt: StoryMinutes; readonly excused?: boolean; readonly mission?: MissionId } | null;
  /** The player said "nearly done" about this mission. */
  readonly promise: MissionId | null;
  readonly report?: { number: number; mission: MissionId; until: number } | null;
  readonly invitedAt?: number | null;
  /** When the player first saw the problem of the open mission. */
  readonly problemSeenAt: StoryMinutes | null;

  readonly visit: {
    readonly person: PersonId;
    readonly reason: "no reply" | "drop-in" | "other";
    readonly arrivedAt: StoryMinutes | null;
    /** The player walked up to the visitor before the visitor reached the desk. */
    readonly metOnTheWay: boolean;
    /** Diane comes because of a message that the player could not answer (PC-6). */
    readonly excused?: boolean;
  } | null;
  readonly talk: Talk | null;
  /** When the player last talked to each coworker in person. */
  readonly talkedAt: Readonly<Partial<Record<PersonId, StoryMinutes>>>;

  readonly cluesGiven: Readonly<Partial<Record<MissionId, number>>>;
  readonly lastClueAt: StoryMinutes | null;
  /** When Marcus gives the modest player's free clue. */
  readonly freeClueAt: StoryMinutes | null;

  /** What Marcus asked about the last change that solved a ticket (PPL-7), until it is gone. Missing until the first one. */
  readonly review?: { readonly mission: MissionId; readonly asked: readonly Pick<ReviewRemark, "kind" | "name">[] } | null;

  /**
   * PC-11: the pull requests that Marcus has read. A day without this list began before the bank had pull requests. There
   * he writes in the chat, and `review` is what he asked.
   */
  readonly requests?: readonly RequestReview[];

  /** Marcus's last command (PPL-6), until he has explained it. Days from an earlier version do not have this. */
  readonly pasted?: { readonly mission: MissionId; readonly explained: string } | null;

  readonly thought: { readonly text: string; readonly until: StoryMinutes } | null;
  /** BRK-2: one hint per break. A break lasts until the player is back at the desk. */
  readonly hadIdeaOnThisBreak: boolean;

  /**
   * The talk with the rubber duck, and what the player still has to put into words. Null while nobody talks to it.
   * Days from an earlier version do not have this, or `work`.
   */
  readonly duck?: { readonly topic?: MissionId; readonly lines: readonly DuckLine[]; readonly questions: readonly string[] } | null;
  readonly work?: Work;

  /** Trips to the coffee machine that are still to come or going on. */
  readonly errands: readonly { readonly person: PersonId; readonly leavesAt: StoryMinutes; readonly backAt: StoryMinutes }[];
}

export function newPeopleState(): PeopleState {
  return {
    seed: Math.floor(Math.random() * 2 ** 31),
    messages: [],
    open: "diane",
    planned: [],
    used: [],
    workStartedAt: null,
    lastInterruptionAt: 0,
    nextChatterAt: 0,
    nextDropInAt: 0,
    checkIn: { after: 0, share: 1, shift: 0 },
    dianeHeardAt: null,
    question: null,
    promise: null,
    report: null,
    invitedAt: null,
    problemSeenAt: null,
    visit: null,
    talk: null,
    talkedAt: {},
    cluesGiven: {},
    lastClueAt: null,
    freeClueAt: null,
    requests: [],
    thought: null,
    hadIdeaOnThisBreak: false,
    errands: [],
  };
}

/** The game and this folder's own data. Every function in this folder works on both. */
export interface Desk {
  readonly game: Game;
  readonly own: OwnData<PeopleState>;
}

export function change({ own }: Desk, next: Partial<PeopleState>): void {
  own.setState({ ...own.getState(), ...next });
}

export const now = ({ game }: Desk): StoryMinutes => game.getState().clock.minutes;

/** How long a short wait is on the clock. A coffee slows the clock, but nobody talks slower because of it (BRK-4). */
export const wait = ({ game }: Desk, minutes: StoryMinutes): StoryMinutes => minutes * clockPace(game.getState());

export const isFree = ({ game }: Desk): boolean => STAGES[game.getState().story.stage].free;

/** The mission whose ticket the player works on, or undefined. */
export const openMission = ({ game }: Desk): MissionId | undefined => currentMission(game.getState());

/** Whether a mission still needs ideas and clues. */
export const needsHelp = ({ status, solved }: MissionProgress): boolean => status === "open" && !solved;

export const fill = ({ game }: Desk, text: string): string => writeAbout(game.getState().player, text);

export function fillReplies(desk: Desk, replies: readonly Reply[] | Replies): Reply[] {
  return replies.map((reply) => ({
    ...reply,
    text: fill(desk, reply.text),
    ...(reply.answer !== undefined && { answer: fill(desk, reply.answer) }),
  }));
}

/** Does something only the first time today. Returns whether this was the first time. */
export function once(desk: Desk, name: string): boolean {
  const { used } = desk.own.getState();
  if (used.includes(name)) {
    return false;
  }
  change(desk, { used: [...used, name] });
  return true;
}

/** A number from 0 up to 1. */
export function roll(desk: Desk): number {
  const seed = (desk.own.getState().seed + 0x6d2b79f5) | 0;
  change(desk, { seed });
  let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
}

/** A whole number of minutes from -most to most. */
export const around = (desk: Desk, most: number): number => Math.round((roll(desk) * 2 - 1) * most);

/** One of these that was not used today. Undefined when all of them were. */
export function pickUnused<Item extends { readonly id: string }>(desk: Desk, items: readonly Item[]): Item | undefined {
  const { used } = desk.own.getState();
  const left = items.filter(({ id }) => !used.includes(id));
  const picked = left[Math.floor(roll(desk) * left.length)];
  if (picked) {
    once(desk, picked.id);
  }
  return picked;
}

/** One of these texts. It starts again from the beginning when all were used, which is fine for "Great, thank you!". */
export function pickText(desk: Desk, name: string, texts: readonly string[]): string {
  const items = texts.map((text, index) => ({ id: `${name}/${index}`, text }));
  const picked = pickUnused(desk, items);
  if (picked) {
    return picked.text;
  }
  const { used } = desk.own.getState();
  change(desk, { used: used.filter((id) => !id.startsWith(`${name}/`)) });
  return pickText(desk, name, texts);
}
