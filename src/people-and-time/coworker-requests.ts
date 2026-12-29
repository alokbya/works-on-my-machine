// The coworkers' own pull requests (PC-14, PPL-8). The player is one of the reviewers, and nothing depends on them.
//
//   its author asks for a review ─┬─► the player sends one ─► the author answers each remark ─┐
//                                 └─► nobody comes ─► after a while ──────────────────────────┴─► Marcus says what he
//   noticed ─► if something was wrong: a correction ─► an approval, if there is none ─► merged
//
// What comes next follows from what the saved day already has, so there is no second plan that could get out of step. The
// team likes a player who finds a real mistake a little more. Nothing else about a review costs or brings anything, and
// nobody mentions a review that never came.

import {
  addressOf, type CoworkerComment, type CoworkerRequest, type CoworkerRequestProgress, isReading, isRight, nameOfRequest, otherReviewers,
} from "../shared/coworker-requests.ts";
import type { StoryMinutes } from "../shared/time.ts";
import { plan } from "./messages.ts";
import { write } from "./review.ts";
import { around, change, type Desk, now, pickText, wait } from "./state.ts";
import { ASKS_FOR_REVIEW, COWORKER_REQUEST, OPINION } from "./timing.ts";
import { words } from "./words/coworker-requests.ts";

interface Step {
  /** Story minutes after the one before it. */
  readonly after: number;
  readonly does: "corrected" | "merged" | Omit<CoworkerComment, "at">;
}

/** Everything that the coworkers still do after the review, or without one. */
export function stepsOf(request: CoworkerRequest, review: CoworkerRequestProgress["review"]): readonly Step[] {
  const { author, mistake, fine = "" } = request;
  const remarks = review?.remarks ?? [];
  const [approver = "marcus"] = otherReviewers(author);
  const said = new Set<string>();
  const answers = remarks.map((remark): Step => {
    const right = isRight(request, remark);
    const about = right ? "the mistake" : remark.concern;
    const text = said.has(about) ? words[author].sameAgain : right ? mistake!.found : request.answers[remark.concern];
    said.add(about);
    return { after: COWORKER_REQUEST.nextAnswer, does: { from: author, text, file: remark.file, line: remark.line } };
  });
  const comment = (does: Omit<CoworkerComment, "at">): Step => ({ after: COWORKER_REQUEST.marcusWrites, does });
  const rest: readonly Step[] = mistake
    ? [
      ...!remarks.some((remark) => isRight(request, remark)) ? [comment({ from: "marcus", text: mistake.noticed, file: mistake.file, line: mistake.line })]
        : mistake.agrees ? [comment({ from: "marcus", text: mistake.agrees, file: mistake.file, line: mistake.line })] : [],
      { after: COWORKER_REQUEST.corrects, does: "corrected" },
      comment({ from: approver, text: words[approver].approvesCorrection, approves: true }),
    ]
    : [
      comment({ from: "marcus", text: fine, ...author !== "marcus" && { approves: true } }),
      ...author === "marcus" && !review?.approves ? [comment({ from: approver, text: words[approver].approves, approves: true })] : [],
    ];
  return [...answers, ...rest, { after: COWORKER_REQUEST.merges, does: "merged" }];
}

/** The author's messages of the day. Each opens its pull request when it arrives. */
export function planRequestsForReview(desk: Desk): void {
  const { coworkerRequests: today = [] } = desk.game.getState();
  today.forEach(({ id }, index) => {
    const request = desk.game.coworkerRequests[id];
    const average = ASKS_FOR_REVIEW[index];
    if (request && average) {
      const text = tell(request, pickText(desk, `asks/${request.author}`, words[request.author].asks));
      plan(desk, { kind: "reaction", from: request.author, text, due: average + around(desk, 6), opens: id });
    }
  });
}

/** The address has a line of its own, and the chat makes a link of it. */
const tell = (request: CoworkerRequest, text: string): string =>
  `${write(text, { program: request.repository.replaceAll("-", " ") })}\n${addressOf(request)}`;

/** When the next step is due. Counted in whole minutes, because the coworkers look at the clock once a minute. */
function dueAt(desk: Desk, progress: CoworkerRequestProgress, step: Step): number {
  const { openedAt = 0, review, comments, correctedAt } = progress;
  if (comments.length > 0) {
    return Math.floor(Math.max(comments.at(-1)!.at, correctedAt ?? 0)) + wait(desk, step.after);
  }
  return Math.floor(review ? review.at + wait(desk, COWORKER_REQUEST.firstAnswer) : openedAt + COWORKER_REQUEST.withoutThePlayer);
}

interface Open {
  readonly request: CoworkerRequest;
  readonly progress: CoworkerRequestProgress;
  /** Everything that is still to come. */
  readonly steps: readonly Step[];
}

function take({ game }: Desk, { request, progress: { review } }: Open, { does }: Step): void {
  const { id } = request;
  const happened = game.send(typeof does === "object" ? { type: "coworker-request/commented", request: id, ...does } : { type: `coworker-request/${does}`, request: id });
  // There is only one correction, so the bonus comes once, whatever else the player said.
  if (happened && does === "corrected" && review?.remarks.some((remark) => isRight(request, remark))) {
    game.send({ type: "opinion/changed", by: OPINION.foundMistake, reason: `Found the mistake in ${nameOfRequest(request)}` });
  }
}

const openOnes = ({ game }: Desk): readonly Open[] => (game.getState().coworkerRequests ?? []).flatMap((progress) => {
  const request = game.coworkerRequests[progress.id];
  const done = progress.comments.length + (progress.correctedAt === undefined ? 0 : 1);
  return progress.status === "open" && request ? [{ request, progress, steps: stepsOf(request, progress.review).slice(done) }] : [];
});

/**
 * Runs once a minute, and never on every tick: an event from inside a listener waits for its turn, so a second look before
 * that would do the same step again. A player who has the page open can still finish the review.
 */
export function followCoworkerRequests(desk: Desk, at: StoryMinutes): void {
  const state = desk.game.getState();
  if (state.story.stage !== "work") {
    return;
  }
  for (const open of openOnes(desk)) {
    const { request, progress, steps: [step] } = open;
    const mayBegin = progress.review !== undefined || progress.comments.length > 0 || !isReading(state, request);
    if (!step || !mayBegin || at < dueAt(desk, progress, step)) {
      continue;
    }
    take(desk, open, step);
    if (step.does === "merged" && progress.review && !isReading(state, request)) {
      plan(desk, { kind: "reaction", from: request.author, text: tell(request, words[request.author].merged), due: at });
    }
  }
}

/** Everybody goes home at five, and nobody leaves a pull request open. */
export function finishCoworkerRequests(desk: Desk): void {
  for (const open of openOnes(desk)) {
    open.steps.forEach((step) => take(desk, open, step));
  }
}

/** Two things to read at once are too many, so the chat without a reason waits. */
export function onAskedForReview(desk: Desk): void {
  change(desk, { nextChatterAt: Math.max(desk.own.getState().nextChatterAt, now(desk) + COWORKER_REQUEST.quietAfter) });
}
