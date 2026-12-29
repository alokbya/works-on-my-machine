// Every number that decides how often and how much. Change the pace of the day here (step 6 of INTENT.md).
// All times are story minutes. One of them lasts ten real seconds.

import type { PersonId } from "../shared/people.ts";
import type { Introduction } from "../shared/story.ts";
import { at } from "./words/types.ts";

/** Nobody interrupts in the first minutes after standup. */
export const QUIET_AFTER_STANDUP = 7;
/** Between two messages, or a visit and a message. Answers and clues that the player asked for do not wait. */
export const BETWEEN_INTERRUPTIONS = 5;
/** Nobody chats without a reason right after Diane needed something. */
export const QUIET_AFTER_DIANE = 12;
/** Nobody chats without a reason at these times. Diane's questions and the missions' messages still arrive. */
export const QUIET_TIMES = [
  [at(10, 20), at(11)],
  [at(13), at(13, 45)],
  [at(15), at(15, 40)],
] as const;

/** PPL-2: without a reply, Diane stands up after this time. */
export const DIANE_WAITS = 15;
/** The walk to the player's desk. */
export const WALK_TO_DESK = 2;
/** She asks nothing after this time, so that a visit ends before 5 pm. */
export const LAST_CHECK_IN = at(16, 35);
export const LAST_VISIT = at(16, 54);

const INTRODUCTIONS: Readonly<Record<Introduction, { readonly checkIns: number; readonly chatter: number }>> = {
  confident: { checkIns: 1.3, chatter: 34 },
  modest: { checkIns: 0.75, chatter: 34 },
  joking: { checkIns: 1, chatter: 21 },
};

/**
 * The time between Diane's check-ins: 45 minutes at an opinion of 0, 70 at 50, and 95 at 100. After the confident
 * introduction it is 30% longer, and after the modest one 25% shorter.
 */
export function checkInInterval(opinion: number, introduction: Introduction | null): number {
  return (45 + opinion / 2) * (introduction ? INTRODUCTIONS[introduction].checkIns : 1);
}
/** The first check-in of a mission comes after this share of the interval. */
export const FIRST_CHECK_IN = 0.3;
/** A question that a mission brings may come after this share of the usual time, so that it still fits the moment. */
export const MISSION_QUESTION = 0.6;
/** Diane never asks again this soon after she heard from the player. */
export const AFTER_DIANE_HEARD = 25;

/** The average time between two messages without a reason. */
export const chatterInterval = (introduction: Introduction | null): number =>
  introduction ? INTRODUCTIONS[introduction].chatter : 34;

/** Useful by accident is still an accident: the player first gets this long with the problem. */
export const USEFUL_AFTER_PROBLEM = 20;
/** Diane does not chat shortly before she asks something. */
export const BEFORE_CHECK_IN = 20;

/** Only after the joking introduction: Gwen or Sam comes by. */
export const FIRST_DROP_IN = 65;
export const BETWEEN_DROP_INS = 105;
/** Two visits never follow each other closely. */
export const DROP_IN_AFTER_DIANE = 25;
export const LAST_DROP_IN = at(16, 20);
/** Someone other than Diane does not wait long at an empty desk. */
export const DROP_IN_WAITS = 3;

/** The modest introduction's free clue: after the player saw the problem, or at the latest after the mission began. */
export const FREE_CLUE_AFTER_PROBLEM = 15;
export const FREE_CLUE_AT_LATEST = 50;
/** Marcus gives no new clue in person this soon after the last one. */
export const BETWEEN_CLUES = 10;

/** When someone mentions that a solved ticket can be closed. */
export const REMIND_TO_CLOSE = 8;

/** PC-11: until somebody has tried a merged change that does not solve its ticket, and says so. */
export const TRIES_THE_FIX = 2;

/** PPL-7: Marcus writes this long after a solved ticket reached the test site, and after the player changed what he asked about. */
export const READS_CHANGE = 4;
export const READS_CHANGE_AGAIN = 2;

/** PC-11: Marcus reads a pull request while Build Mule tests it, so that he costs the player nothing. */
export const READS_REQUEST = 0.5;
export const ANSWERS_IN_REQUEST = 0.4;
/** PC-11: after this time he only asks questions, and approves at once. The player needs time to change something before 5 pm. */
export const LAST_REQUESTED_CHANGE = at(16, 30);

/**
 * PC-14: when a coworker asks for a review, on average. The first one comes after the player has had some time with the
 * first ticket, and both leave enough of the day for somebody else to do it.
 */
export const ASKS_FOR_REVIEW = [at(10, 1), at(13, 52)] as const;
/** PPL-8: how long the coworkers take for the steps after that. Whoever has sent a review can stay on the page and watch. */
export const COWORKER_REQUEST = {
  /** Without the player's review, somebody else reads it after this time. */
  withoutThePlayer: 150,
  firstAnswer: 2,
  nextAnswer: 1,
  marcusWrites: 2,
  corrects: 3,
  merges: 1,
  /** Nobody chats without a reason this soon after somebody asked for a review. */
  quietAfter: 15,
} as const;

/** PC-11: when somebody asks about a ticket that the player closed before the merge. */
export const ASKS_ABOUT_MERGE = 6;

/** A coworker has no time for a second talk this soon after the first. */
export const BETWEEN_TALKS = 10;
/** Diane is glad about an update that she did not have to ask for, but not all the time. */
export const BETWEEN_UPDATES = 40;
/** How long someone waits for an answer in person. */
export const PATIENCE = { visit: 10, "walk-up": 2 } as const;

/** Reading time of one spoken line. */
export const timeToSay = (text: string): number => 0.12 + text.length * 0.0045;

/** An idea stays this long, and at most this long once the player is back at the desk. */
export const THOUGHT_STAYS = 8;
export const THOUGHT_STAYS_AT_DESK = 2;

/** The rubber duck says nothing for a second and a half. Then the character needs two seconds to notice something. */
export const DUCK_SILENCE = 0.15;
export const DUCK_THOUGHT = 0.2;

/** What changes the team's opinion, next to the replies and the choices, which carry their own number. */
export const OPINION = {
  ticketClosed: 6,
  dianeHadToCome: -4,
  dianeWaitedLong: -1,
  noAnswerInPerson: -2,
  brokenPromise: -3,
  /** PC-11: a reason against Marcus's change that he can check, and that is not true. */
  falseReason: -2,
  /** PPL-8: the player's review found what was wrong in a coworker's pull request. */
  foundMistake: 2,
} as const;
/** "Waited long" at an empty desk. */
export const LONG_WAIT = 10;

/** When coworkers get coffee, on average. */
export const ERRANDS: readonly { readonly person: PersonId; readonly at: number; readonly minutes: number }[] = [
  { person: "sam", at: at(9, 50), minutes: 5 },
  { person: "gwen", at: at(10, 25), minutes: 8 },
  { person: "marcus", at: at(11, 5), minutes: 4 },
  { person: "diane", at: at(11, 40), minutes: 4 },
  { person: "gwen", at: at(13, 10), minutes: 9 },
  { person: "sam", at: at(13, 45), minutes: 5 },
  { person: "marcus", at: at(14, 30), minutes: 5 },
  { person: "diane", at: at(15, 0), minutes: 4 },
  { person: "gwen", at: at(15, 25), minutes: 8 },
  { person: "sam", at: at(16, 0), minutes: 4 },
];
export const WALK_TO_COFFEE = 1;
