// Marcus reads the change that solved a ticket, and asks about at most two things in it (PPL-7). Developer tools finds
// them, and this file decides what he says. The fix counts whatever he writes, and so does every reply.
// Since PC-11, he does this in the pull request (pull-requests.ts). The chat is for days from before that.

import type { ReviewKind, ReviewRemark } from "../shared/computer.ts";
import type { GameEventOf } from "../shared/events.ts";
import { plan, takeFromPlan } from "./messages.ts";
import { change, type Desk, now, pickText } from "./state.ts";
import { READS_CHANGE, READS_CHANGE_AGAIN } from "./timing.ts";
import * as words from "./words/review.ts";

const AT_MOST = 2;

/** The most important remarks, each about something else. */
export function pickRemarks(remarks: readonly ReviewRemark[]): ReviewRemark[] {
  return remarks.filter(({ kind }, index) => remarks.findIndex((other) => other.kind === kind) === index).slice(0, AT_MOST);
}

/** Fills in the words in square brackets. The player chose some of them, and the chat would take curly braces for its own placeholders. */
export function write(text: string, values: Readonly<Record<string, string | number>>): string {
  return text.replace(/\[(\w+)\]/g, (whole, word: string) => String(values[word] ?? whole).replace(/[{}]/g, ""));
}

export const about = (text: string, { name, other, file, line }: ReviewRemark) => write(text, { name, other, line, file: file.split("/").at(-1)! });

const ABOUT_TESTS: readonly ReviewKind[] = ["passes anyway", "no test", "not run"];
const WITHOUT_PROOF: readonly ReviewKind[] = ["passes anyway", "no test"];

/** Whether the newer version still gives a reason for the same question. A useless test with a new name does, and so does a test that is gone. */
export const isStillThere = (asked: Pick<ReviewRemark, "kind" | "name">, remarks: readonly ReviewRemark[]): boolean => remarks.some(({ kind, name }) =>
  kind === asked.kind && name === asked.name || ABOUT_TESTS.includes(asked.kind) && WITHOUT_PROOF.includes(kind));

function planReview(desk: Desk, { mission, remarks }: GameEventOf<"code/reviewed">): void {
  const { game } = desk;
  const ticket = game.missions[mission]?.ticket.number;
  if (!ticket) {
    return;
  }
  const isLate = game.getState().story.stage === "late";
  const asked = pickRemarks(remarks);
  const message = { kind: "review", from: "marcus", due: now(desk) + READS_CHANGE, useful: true } as const;
  change(desk, { review: { mission, asked: asked.map(({ kind, name }) => ({ kind, name })) } });
  if (asked.length === 0) {
    plan(desk, { ...message, text: write(isLate ? words.cleanAtHome : pickText(desk, "review-clean", words.clean), { ticket }) });
    return;
  }
  const leadIn = write(isLate ? words.leadInAtHome : pickText(desk, "review-lead-in", words.leadIns), { ticket });
  const instead = asked.map((remark) => about(words.questions[remark.kind].instead, remark)).join("\n");
  plan(desk, {
    ...message,
    text: [`${leadIn} ${words.howMany[asked.length - 1]}`, ...asked.map((remark) => about(words.questions[remark.kind].ask, remark))].join("\n"),
    replies: words.replies.map((reply) => ({ answer: instead, ...reply })),
  });
}

export function onReviewed(desk: Desk, event: GameEventOf<"code/reviewed">): void {
  const { planned, review } = desk.own.getState();
  const waiting = planned.find(({ kind }) => kind === "review");
  if (!event.again) {
    planReview(desk, event);
  } else if (waiting && review?.mission === event.mission) {
    takeFromPlan(desk, waiting); // He has not written yet, so he reads the newer version.
    planReview(desk, event);
  } else if (review?.mission === event.mission && review.asked.length > 0
    && !review.asked.some((asked) => isStillThere(asked, event.remarks))) {
    change(desk, { review: null });
    plan(desk, { kind: "review", from: "marcus", text: pickText(desk, "review-thanks", words.thanks), due: now(desk) + READS_CHANGE_AGAIN, useful: true });
  }
}
