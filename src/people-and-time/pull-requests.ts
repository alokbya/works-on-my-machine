// Marcus and the pull requests (PC-11, PPL-7). He reads each one, approves it, and asks about at most two things.
//
//   Developer tools has compared the code ─► his comment is planned ─► "pull-request/commented" with his approval
//                                            the player replies ─────► his answer, in the same place
//
// A comment is not an interruption like a chat message: the player waits for it. So it does not keep its distance from
// other messages, and a check on every tick of the clock sends it. After 5 pm nobody writes. Marcus comes in early on
// Wednesday, and Developer tools lets him approve and merge what is left.

import type { ReviewRemark } from "../shared/computer.ts";
import type { GameEventOf } from "../shared/events.ts";
import { LATEST } from "../shared/time.ts";
import { about, isStillThere, pickRemarks, write } from "./review.ts";
import { change, type Desk, now, pickText, type RequestReview, wait } from "./state.ts";
import { ANSWERS_IN_REQUEST, READS_REQUEST } from "./timing.ts";
import * as words from "./words/pull-requests.ts";
import { howMany, questions, thanks } from "./words/review.ts";

type Comment = RequestReview["comments"][number];

const all = (desk: Desk): readonly RequestReview[] => desk.own.getState().requests ?? [];

function save(desk: Desk, review: RequestReview): void {
  change(desk, { requests: [...all(desk).filter(({ number }) => number !== review.number), review] });
}

const soon = (desk: Desk, minutes: number): number => Math.min(now(desk) + wait(desk, minutes), LATEST);

/** What he writes about a pull request that he sees for the first time, or whose newest version he has not commented yet. */
function firstComment(desk: Desk, { number, mission, remarks }: GameEventOf<"pull-request/reviewed">): RequestReview {
  const ticket = mission && desk.game.missions[mission]?.ticket.number;
  const comment = (text: string, more: Partial<Comment> = {}): Comment => ({ text, due: soon(desk, READS_REQUEST), approves: true, ...more });
  if (!ticket || !remarks) {
    return { number, mission, asked: [], instead: "", comments: [comment(ticket ? words.skimmed : words.withoutTicket)] };
  }
  const before = all(desk).filter((other) => other.mission === mission && other.number !== number).flatMap(({ asked }) => asked);
  const isNew = ({ kind, name }: ReviewRemark) => !before.some((old) => old.kind === kind && old.name === name);
  const asked = pickRemarks(remarks.filter(isNew));
  if (asked.length === 0) {
    const text = remarks.length > 0 ? words.askedBefore : pickText(desk, "request-clean", words.clean);
    return { number, mission, asked: [], instead: "", comments: [comment(write(text, { ticket }))] };
  }
  const leadIn = write(pickText(desk, "request-lead-in", words.leadIns), { ticket });
  return {
    number, mission, asked: asked.map(({ kind, name }) => ({ kind, name })),
    instead: asked.map((remark) => about(questions[remark.kind].instead, remark)).join("\n"),
    comments: [comment(
      [`${leadIn} ${howMany[asked.length - 1]}`, ...asked.map((remark) => about(questions[remark.kind].ask, remark))].join("\n"),
      { replies: words.replies.map(({ text }) => text) },
    )],
  };
}

export function onRequestReviewed(desk: Desk, event: GameEventOf<"pull-request/reviewed">): void {
  const known = all(desk).find(({ number }) => number === event.number);
  if (!known || known.comments.some(({ approves }) => approves)) {
    save(desk, firstComment(desk, event)); // He has not written yet, so he reads the newer version.
  } else if (event.remarks && known.asked.length > 0 && !known.asked.some((asked) => isStillThere(asked, event.remarks!))) {
    const text = pickText(desk, "review-thanks", thanks);
    save(desk, { ...known, asked: [], comments: [...known.comments, { text, due: soon(desk, READS_REQUEST) }] });
  }
}

export function onRequestReplied(desk: Desk, { number, reply }: GameEventOf<"pull-request/replied">): void {
  const known = all(desk).find((review) => review.number === number);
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
