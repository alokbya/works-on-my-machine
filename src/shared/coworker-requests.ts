// The pull requests of the coworkers, which the player may review (PC-14, PPL-8).
//
//   planned ─► open ─┬─► the player reviews it, once ─────┐
//                    └─► nobody does, for quite a while ──┴─► the coworkers write what they think ─► merged
//
// They belong to other programs of the bank, so none of them has a ticket or touches the player's code. Developer tools
// draws the pages, and People and time decides who writes when. docs/coworker-request-format.md describes the content.

import type { SourceFiles } from "./computer.ts";
import { type Developer, DEVELOPERS, type PersonId } from "./people.ts";
import { type GameState, REQUESTS_SITE } from "./state.ts";
import type { StoryMinutes } from "./time.ts";

/**
 * What can worry the player about a line. The list is the same for every pull request, so it gives nothing away. The order
 * is the one on the page, and Rash counts it from 1.
 */
export const CONCERN_IDS = ["wrong result", "crash", "twice", "silent", "slow", "exposed"] as const;
export type Concern = (typeof CONCERN_IDS)[number];

export const CONCERNS: Readonly<Record<Concern, string>> = {
  "wrong result": "This gives a wrong result for some values.",
  "crash": "This can crash.",
  "twice": "This does something twice when it runs again.",
  "silent": "Nobody hears about it when this fails.",
  "slow": "This gets slow with a lot of data.",
  "exposed": "Somebody can see something here that they shouldn't.",
};

/** A line of the first version, counted from 1, and what worries the player there. */
export interface Remark {
  readonly file: string;
  readonly line: number;
  readonly concern: Concern;
}

/** Enough to say something, and too few to mark everything. */
export const MOST_REMARKS = 3;

/** What a coworker wrote. `file` and `line`: a place in the first version. */
export interface CoworkerComment {
  readonly from: PersonId;
  readonly at: StoryMinutes;
  readonly text: string;
  readonly approves?: boolean;
  readonly file?: string;
  readonly line?: number;
}

/** One of today's pull requests by a coworker, as the saved day knows it. */
export interface CoworkerRequestProgress {
  /** The folder in content/coworker-requests. */
  readonly id: string;
  /** "planned": nobody has seen it yet. */
  readonly status: "planned" | "open" | "merged";
  readonly openedAt?: StoryMinutes;
  /** Missing until the player sends a review. There is only one for each pull request. */
  readonly review?: { readonly at: StoryMinutes; readonly approves: boolean; readonly remarks: readonly Remark[] };
  readonly comments: readonly CoworkerComment[];
  /** When the author pushed a correction. */
  readonly correctedAt?: StoryMinutes;
  readonly mergedAt?: StoryMinutes;
}

/** The content of a coworker's pull request. */
export interface CoworkerRequest {
  readonly id: string;
  /** Another program of the bank, such as "nightly-job". */
  readonly repository: string;
  readonly number: number;
  readonly author: Developer;
  readonly branch: string;
  readonly title: string;
  readonly text: string;
  readonly before: SourceFiles;
  readonly after: SourceFiles;
  /** What the author says when the player worries about something else than the real mistake. */
  readonly answers: Readonly<Record<Concern, string>>;
  /** Missing when the change is right as it is. */
  readonly mistake?: {
    /** Every remark that is right: one of these concerns, anywhere between these lines. */
    readonly counts: readonly { readonly concerns: readonly Concern[]; readonly file: string; readonly from: number; readonly to: number }[];
    /** What the author says when the player found it. */
    readonly found: string;
    /** What Marcus writes when the player did not. */
    readonly noticed: string;
    /** What Marcus adds when the player did. Missing when he is the author. */
    readonly agrees?: string;
    /** The place that both write about. */
    readonly file: string;
    readonly line: number;
    /** The message of the commit that corrects it. */
    readonly correction: string;
    readonly corrected: SourceFiles;
  };
  /** What Marcus writes about a change that is right. */
  readonly fine?: string;
}

/** Whether the player has found the mistake. Every defensible answer counts, and not only one line and one concern. */
export const isRight = ({ mistake }: CoworkerRequest, { file, line, concern }: Remark): boolean =>
  mistake?.counts.some((place) => place.file === file && line >= place.from && line <= place.to && place.concerns.includes(concern)) ?? false;

/** The other developers. The player is one of the reviewers, too, on every pull request. */
export const otherReviewers = (author: PersonId): Developer[] => DEVELOPERS.filter((id) => id !== author);

/** "/nightly-job/pulls/7", below REQUESTS_SITE. The player's own program has no name in its addresses. */
export const pathOf = ({ repository, number }: Pick<CoworkerRequest, "repository" | "number">): string => `/${repository}/pulls/${number}`;

export const addressOf = (request: Pick<CoworkerRequest, "repository" | "number">): string => REQUESTS_SITE + pathOf(request);

/** "nightly-job #7" */
export const nameOfRequest = ({ repository, number }: Pick<CoworkerRequest, "repository" | "number">): string => `${repository} #${number}`;

/** Whether the player can still review it. As soon as somebody else has begun, their words would give it away. */
export const canReview = ({ status, review, comments }: CoworkerRequestProgress): boolean =>
  status === "open" && !review && comments.length === 0;

/** Whether the player has the page of this pull request in front of them. */
export const isReading = ({ computer, player }: GameState, request: CoworkerRequest): boolean =>
  player.view === "monitor" && computer.openTool === "browser" && computer.browserAddress === addressOf(request);
