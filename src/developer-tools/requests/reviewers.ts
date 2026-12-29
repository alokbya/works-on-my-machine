// What each reviewer of a pull request has done so far. The page always says it in words, and one approval is enough: after
// that, nobody who said nothing looks late.

import { otherReviewers } from "../../shared/coworker-requests.ts";
import { PEOPLE } from "../../shared/people.ts";
import { type ToReview, whyNot } from "../coworker-requests.ts";
import { APPROVALS_NEEDED, approvalsOf, type PullRequest, reviewersFor } from "../pull-requests.ts";

export interface Reviewer {
  readonly name: string;
  readonly did: "approved" | "asked" | "nothing";
  readonly says: string;
}

const approved = { did: "approved", says: "Approved" } as const;
const asked = { did: "asked", says: "Asked for a change" } as const;
const nothing = (says: string) => ({ did: "nothing", says }) as const;

/** The reviewers of the player's own pull request, or of one that a coworker wrote for the same program. */
export function reviewersOf(request: PullRequest): readonly Reviewer[] {
  const { reviewers = reviewersFor(request.author), comments, status } = request;
  const approvals = approvalsOf(request);
  const quiet = approvals.length >= APPROVALS_NEEDED || status === "merged" ? "Not needed" : status === "closed" ? "No review" : "Nothing yet";
  return reviewers.map((id) => ({
    name: PEOPLE[id].name,
    ...approvals.includes(id) ? approved : comments.some(({ from, asksForChange }) => from === id && asksForChange) ? asked : nothing(quiet),
  }));
}

/** Those of a coworker's pull request for another program (PC-14). The player is one of them, and may leave it to the others. */
export function reviewersOfCoworker(toReview: ToReview, player: string): readonly Reviewer[] {
  const { request, progress: { comments, review, status } } = toReview;
  const isApproved = review?.approves || comments.some(({ approves }) => approves);
  const others = otherReviewers(request.author).map((id) => {
    const said = comments.filter(({ from }) => from === id);
    return {
      name: PEOPLE[id].name,
      // Whoever has something to say and does not approve wants a correction.
      ...said.some(({ approves }) => approves) ? approved : said.length > 0 ? asked : nothing(isApproved || status === "merged" ? "Not needed" : "Nothing yet"),
    };
  });
  const remarks = review?.remarks.length ?? 0;
  return [...others, {
    name: `${player} (you)`,
    ...review?.approves ? approved : review ? nothing(`Sent ${remarks} remark${remarks === 1 ? "" : "s"}`) : nothing(whyNot(toReview) ? "Not needed" : "If you like"),
  }];
}
