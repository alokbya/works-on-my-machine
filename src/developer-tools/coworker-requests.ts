// The player's review of a coworker's pull request (PC-14), for its page and for Rash. The player marks lines and picks
// a concern for each. Nobody sees these remarks until the player sends them, all at once, and there is one review for
// each pull request. What happens after that comes from People and time, as events.

import {
  type Concern, CONCERN_IDS, CONCERNS, type CoworkerRequest, type CoworkerRequestProgress, canReview, MOST_REMARKS, nameOfRequest, type Remark,
} from "../shared/coworker-requests.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { PEOPLE, type PersonId } from "../shared/people.ts";
import type { GameState } from "../shared/state.ts";
import type { StoryMinutes } from "../shared/time.ts";
import { countLines } from "./git/conflicts.ts";
import { changedFiles, type DeveloperState } from "./state.ts";
import { storySeconds } from "./story-date.ts";

/** A pull request of today, and how far it is. */
export interface ToReview {
  readonly request: CoworkerRequest;
  readonly progress: CoworkerRequestProgress;
}

/** One entry below a pull request, the oldest one first. */
export type Entry =
  | { readonly kind: "comment"; readonly from: PersonId | "player"; readonly at: StoryMinutes; readonly text: string; readonly approves?: boolean; readonly file?: string; readonly line?: number }
  | { readonly kind: "corrected" | "merged"; readonly at: StoryMinutes };

/** Those that have arrived. The newest one comes first, as in every list of Hitching Post. */
export const toReviewIn = ({ coworkerRequests = [] }: GameState, content: Game["coworkerRequests"]): ToReview[] =>
  coworkerRequests.flatMap((progress) => {
    const request = content[progress.id];
    return request && progress.status !== "planned" ? [{ request, progress }] : [];
  }).reverse();

/** They all happen on Tuesday, before 5 pm. */
export const secondsAt = (minutes: StoryMinutes): number => storySeconds(17, minutes);

/** Everything that was said and done. The player's remarks look like everybody else's comments. */
export function entriesOf({ progress: { review, comments, correctedAt, mergedAt } }: ToReview): Entry[] {
  const { remarks = [], approves = false, at = 0 } = review ?? {};
  const correction = correctedAt === undefined ? [] : [{ kind: "corrected" as const, at: correctedAt }];
  const spoken = comments.map((comment): Entry => ({ kind: "comment", ...comment }));
  // The correction stands before the comment that approves it, also when both happened in the same minute.
  const before = correctedAt === undefined ? spoken.length : comments.findLastIndex((comment) => comment.approves);
  return [
    ...remarks.map(({ file, line, concern }): Entry => ({ kind: "comment", from: "player", at, text: CONCERNS[concern], file, line })),
    ...approves ? [{ kind: "comment", from: "player", at, text: remarks.length > 0 ? "Apart from that, it's fine." : "Looks good to me.", approves } as const] : [],
    ...spoken.slice(0, before < 0 ? spoken.length : before), ...correction, ...spoken.slice(before < 0 ? spoken.length : before),
    ...mergedAt === undefined ? [] : [{ kind: "merged" as const, at: mergedAt }],
  ];
}

/** The text of a line in the first version. */
export const quote = ({ after }: CoworkerRequest, file: string, line: number): string => (after[file] ?? "").split("\n")[line - 1]?.trim() ?? "";

export const changeOf = ({ before, after }: Pick<CoworkerRequest, "before" | "after">) =>
  changedFiles({ files: after, committed: before }).map((file) => ({ ...file, ...countLines(before[file.path] ?? "", after[file.path] ?? "") }));

/** Why the player cannot review it anymore, or null. */
export function whyNot({ request, progress }: ToReview): string | null {
  return canReview(progress) ? null
    : progress.review ? `You have reviewed ${nameOfRequest(request)}. One review is all it needs from you.`
    : progress.status === "merged" ? `${nameOfRequest(request)} is merged. Somebody else was faster, and that's fine.`
    : `Somebody else is reviewing ${nameOfRequest(request)} by now, and that's fine.`;
}

export function createReviews({ game, own }: { readonly game: Game; readonly own: OwnData<DeveloperState> }) {
  const draftOf = (id: string): readonly Remark[] => own.getState().reviewDrafts?.[id] ?? [];
  const keep = (id: string, remarks: readonly Remark[]) => own.setState({ ...own.getState(), reviewDrafts: { ...own.getState().reviewDrafts, [id]: remarks } });
  const all = () => toReviewIn(game.getState(), game.coworkerRequests);

  return {
    all,
    find: (number: number, repository?: string): ToReview | undefined =>
      all().find(({ request }) => request.number === number && (repository === undefined || request.repository === repository)),
    draftOf,

    /** Marks a line. Gives the reason when that is not possible. */
    mark(review: ToReview, remark: Remark): string | null {
      const { request } = review;
      const draft = draftOf(request.id);
      const problem = whyNot(review)
        ?? (!changeOf(request).some(({ path, change }) => path === remark.file && change !== "deleted") ? `${remark.file} is not part of this change.`
          : quote(request, remark.file, remark.line) === "" ? "There is nothing on that line."
          : draft.some(({ file, line, concern }) => file === remark.file && line === remark.line && concern === remark.concern) ? "You have said that already."
          : draft.length >= MOST_REMARKS ? `${MOST_REMARKS} remarks are enough for one review. Take one back first.` : null);
      if (!problem) {
        keep(request.id, [...draft, remark]);
      }
      return problem;
    },

    takeBack({ request: { id } }: ToReview, remark: Remark): void {
      keep(id, draftOf(id).filter((other) => other !== remark));
    },

    /** Gives the reason when that is not possible. */
    send(review: ToReview, approves: boolean): string | null {
      const { id } = review.request;
      const remarks = draftOf(id);
      const problem = whyNot(review) ?? (!approves && remarks.length === 0 ? "There are no remarks yet." : null);
      if (problem) {
        return problem;
      }
      if (!game.send({ type: "coworker-request/reviewed", request: id, approves, remarks })) {
        return "That did not work just now.";
      }
      keep(id, []);
      return null;
    },
  };
}

export type Reviews = ReturnType<typeof createReviews>;

/** "Marcus Obi" */
export const authorOfRequest = ({ author }: CoworkerRequest): string => PEOPLE[author].name;

/** The concerns with their numbers in Rash. */
export const numberedConcerns: readonly { readonly number: number; readonly concern: Concern; readonly text: string }[] =
  CONCERN_IDS.map((concern, index) => ({ number: index + 1, concern, text: CONCERNS[concern] }));
