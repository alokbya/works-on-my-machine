// Marcus and the pull requests (PC-11, PPL-7). He reads each one and always approves it in the end.
//
//   Developer tools has compared the code ─┬─► nothing serious: he approves, and asks about at most two things
//                                          └─► one thing that he wants changed first
//                                                ├─ the player pushes something ─► he looks again ─┐
//                                                └─ the player gives a reason ─────────────────────┴─► he approves
//
// He asks for one change at most in each pull request, and for the same kind of change once a day. After that, it is only
// a question. A reason that he can check, and that is not true, costs a little of the team's opinion. No reason costs points
// for the ticket.
//
// A comment is not an interruption like a chat message: the player waits for it. So it does not keep its distance from
// other messages, and a check on every tick of the clock sends it. After 5 pm nobody writes. Marcus comes in early on
// Wednesday, and Developer tools lets him approve and merge what is left.

import type { ReviewRemark } from "../shared/computer.ts";
import type { GameEventOf } from "../shared/events.ts";
import { LATEST } from "../shared/time.ts";
import { about, isStillThere, pickRemarks, write } from "./review.ts";
import { change, type Desk, now, pickText, type RequestReview, wait } from "./state.ts";
import { ANSWERS_IN_REQUEST, LAST_REQUESTED_CHANGE, OPINION, READS_REQUEST } from "./timing.ts";
import * as words from "./words/pull-requests.ts";
import * as changes from "./words/requested-changes.ts";
import { howMany, questions, thanks } from "./words/review.ts";

type Reviewed = GameEventOf<"pull-request/reviewed">;
type Comment = RequestReview["comments"][number];

const all = (desk: Desk): readonly RequestReview[] => desk.own.getState().requests ?? [];

function save(desk: Desk, review: RequestReview): void {
  change(desk, { requests: [...all(desk).filter(({ number }) => number !== review.number), review] });
}

const soon = (desk: Desk, minutes: number): number => Math.min(now(desk) + wait(desk, minutes), LATEST);

/** The remarks that he has not mentioned in a pull request for the same ticket. */
function newRemarks(desk: Desk, { mission, remarks }: Reviewed): readonly ReviewRemark[] {
  const before = all(desk).filter((other) => other.mission === mission).flatMap(({ asked }) => asked);
  return (remarks ?? []).filter(({ kind, name }) => !before.some((old) => old.kind === kind && old.name === name));
}

const askAbout = (asked: readonly ReviewRemark[]): Pick<RequestReview, "asked" | "instead"> => ({
  asked: asked.map(({ kind, name }) => ({ kind, name })),
  instead: asked.map((remark) => about(questions[remark.kind].instead, remark)).join("\n"),
});

/** The most important remark that is worth a change. When a ticket asks for a test itself (PC-13), he always wants to see one. */
function findChange(desk: Desk, { number, mission }: Reviewed, remarks: readonly ReviewRemark[]): ReviewRemark | undefined {
  const isWanted = mission && desk.game.missions[mission]?.limitTest;
  const heard = all(desk).flatMap((other) => other.number !== number && other.asksFor ? [other.asksFor.kind] : []);
  return now(desk) > LAST_REQUESTED_CHANGE ? undefined
    : remarks.find(({ kind }) => changes.requestedChanges[kind] && (!heard.includes(kind) || kind === "no test" && isWanted));
}

/** The first line of a catch comes right after it. A line further away says nothing about the catch. */
const isInside = (inner: ReviewRemark, outer: ReviewRemark): boolean =>
  inner.file === outer.file && inner.line >= outer.line && inner.line <= outer.line + 2;

/** Whether the change itself shows that a reason is not true. */
const isUntrue = ({ falseWith }: changes.Reason, wanted: ReviewRemark, remarks: readonly ReviewRemark[]): boolean =>
  remarks.some((remark) => falseWith?.includes(remark.kind) && (remark.kind !== "not run" || isInside(remark, wanted)));

/** Only remarks about a line have a place that is worth showing. */
const placeOf = ({ kind, file, line }: ReviewRemark): Pick<Comment, "file" | "line"> =>
  kind === "no test" || !file ? {} : kind === "test removed" || kind === "note" ? { file } : { file, line };

/** What he writes about a pull request that he sees for the first time, or whose newest version he has not commented yet. */
function firstComment(desk: Desk, event: Reviewed): RequestReview {
  const { number, mission, remarks } = event;
  const ticket = mission && desk.game.missions[mission]?.ticket.number;
  const due = soon(desk, READS_REQUEST);
  const nothing = { number, mission, asked: [], instead: "" };
  if (!ticket || !remarks) {
    return { ...nothing, comments: [{ text: ticket ? words.skimmed : words.withoutTicket, due, approves: true }] };
  }
  const fresh = newRemarks(desk, event);
  const wanted = findChange(desk, event, fresh);
  if (wanted) {
    const { why, reasons } = changes.requestedChanges[wanted.kind]!;
    const leadIn = write(pickText(desk, "request-change", changes.leadIns), { ticket });
    return {
      ...nothing,
      asked: [{ kind: wanted.kind, name: wanted.name }],
      asksFor: { kind: wanted.kind, isOpen: true, untrue: reasons.filter((reason) => isUntrue(reason, wanted, remarks)).map(({ text }) => text) },
      comments: [{ text: [leadIn, about(why, wanted), changes.bothAreFine].join("\n"), due, asksForChange: true, ...placeOf(wanted), replies: reasons.map(({ text }) => text) }],
    };
  }
  const asked = pickRemarks(fresh);
  if (asked.length === 0) {
    const text = remarks.length > 0 ? words.askedBefore : pickText(desk, "request-clean", words.clean);
    return { ...nothing, comments: [{ text: write(text, { ticket }), due, approves: true }] };
  }
  const leadIn = write(pickText(desk, "request-lead-in", words.leadIns), { ticket });
  return {
    ...nothing, ...askAbout(asked),
    comments: [{
      text: [`${leadIn} ${howMany[asked.length - 1]}`, ...asked.map((remark) => about(questions[remark.kind].ask, remark))].join("\n"),
      due, approves: true, replies: words.replies.map(({ text }) => text),
    }],
  };
}

/** The player pushed something after he asked for a change. Whatever it is, he approves. */
function lookAgain(desk: Desk, known: RequestReview, event: Reviewed): RequestReview {
  const { remarks } = event;
  const isDone = remarks !== null && !known.asked.some((asked) => isStillThere(asked, remarks));
  const [question] = isDone ? newRemarks(desk, event) : [];
  const text = !remarks ? changes.lookedBriefly : isDone ? pickText(desk, "request-again", changes.lookedAgain) : changes.notWhatIMeant;
  return {
    ...known, asksFor: { ...known.asksFor!, isOpen: false },
    ...isDone && askAbout(question ? [question] : []),
    comments: [{
      text: [text, ...question ? [changes.andAQuestion, about(questions[question.kind].ask, question)] : []].join("\n"),
      due: soon(desk, READS_REQUEST), approves: true, ...question && { replies: words.replies.map((reply) => reply.text) },
    }],
  };
}

export function onRequestReviewed(desk: Desk, event: Reviewed): void {
  const known = all(desk).find(({ number }) => number === event.number);
  const hasAsked = known?.asksFor && !known.comments.some(({ asksForChange }) => asksForChange);
  if (!known || !hasAsked && known.comments.some(({ approves, asksForChange }) => approves || asksForChange)) {
    // He has not written yet, so he reads the newer version, as if there had never been another one.
    change(desk, { requests: all(desk).filter((review) => review !== known) });
    save(desk, firstComment(desk, event));
  } else if (hasAsked && known.asksFor?.isOpen) {
    save(desk, lookAgain(desk, known, event));
  } else if (event.remarks && known.asked.length > 0 && !known.asked.some((asked) => isStillThere(asked, event.remarks!))) {
    const text = pickText(desk, "review-thanks", thanks);
    save(desk, { ...known, asked: [], comments: [...known.comments, { text, due: soon(desk, READS_REQUEST) }] });
  }
}

/** The player leaves everything as it is, and says why. */
function hearReason(desk: Desk, known: RequestReview, asksFor: NonNullable<RequestReview["asksFor"]>, reply: string): void {
  const reason = changes.requestedChanges[asksFor.kind]?.reasons.find(({ text }) => text === reply);
  const isFalse = asksFor.untrue.includes(reply);
  const text = write((isFalse ? reason?.caught : reason?.answer) ?? changes.fairEnough, { name: known.asked[0]?.name ?? "" });
  save(desk, { ...known, asksFor: { ...asksFor, isOpen: false }, comments: [{ text, due: soon(desk, ANSWERS_IN_REQUEST), approves: true }] });
  if (isFalse && desk.game.getState().story.stage === "work") { // After 5 pm nobody is there to check it.
    desk.game.send({ type: "opinion/changed", by: OPINION.falseReason, reason: "Gave Marcus a reason that is not true" });
  }
}

export function onRequestReplied(desk: Desk, { number, reply }: GameEventOf<"pull-request/replied">): void {
  const known = all(desk).find((review) => review.number === number);
  if (known?.asksFor?.isOpen) {
    hearReason(desk, known, known.asksFor, reply);
    return;
  }
  const chosen = words.replies.find(({ text }) => text === reply);
  const text = chosen && (chosen.answer ?? known?.instead);
  if (known && text) {
    save(desk, { ...known, comments: [...known.comments, { text, due: soon(desk, ANSWERS_IN_REQUEST) }] });
  }
}

/** Runs on every tick. */
export function writeComments(desk: Desk): void {
  const next = all(desk).find(({ comments: [first] }) => first && first.due <= now(desk));
  if (next && desk.game.getState().story.stage === "work") {
    const [{ due: _due, ...comment }, ...comments] = next.comments as [Comment, ...Comment[]];
    save(desk, { ...next, comments }); // Saved first, because the event starts another tick.
    desk.game.send({ type: "pull-request/commented", number: next.number, from: "marcus", ...comment });
  }
}
