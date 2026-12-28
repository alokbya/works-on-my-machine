// Pull requests (PC-11): the only way into the protected master.
//
//   open ─► Build Mule tests the branch ─┐
//      └──► Marcus reads the change ─────┴─► merge ─► master ─► Build Mule deploys it to the test site
//
// Marcus always approves (firm rule 3). What he asks comes from People and time, as events. A pull request needs a build
// that passed and a branch without conflicts, because the bank's test site gets whatever is on master.

import type { CommitId } from "../shared/computer.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { PersonId } from "../shared/people.ts";
import { REQUESTS_SITE } from "../shared/state.ts";
import { commitOf, currentBranch, headOf, MASTER } from "./branches.ts";
import type { CommitInfo } from "./git/objects.ts";
import { fileName } from "./paths.ts";
import type { BankRepository } from "./repository.ts";
import type { DeveloperState, MuleBuild } from "./state.ts";
import { secondsNow } from "./story-date.ts";

export interface RequestComment {
  readonly from: PersonId | "player";
  /** Seconds since 1970, as in a commit. */
  readonly at: number;
  readonly text: string;
  readonly approves?: boolean;
  /** What the player can still answer. Missing for most comments, and after an answer. */
  readonly replies?: readonly string[];
}

export interface PullRequest {
  readonly number: number;
  readonly branch: string;
  readonly title: string;
  readonly text: string;
  /** Full name of whoever opened it. */
  readonly author: string;
  readonly openedAt: number;
  /** The last commit of the branch on the server, or the one that was merged. */
  readonly head: CommitId;
  readonly status: "open" | "merged" | "closed";
  readonly merged?: { readonly commit: CommitId; readonly at: number };
  readonly approved: boolean;
  readonly comments: readonly RequestComment[];
  /** The commit that Marcus has read. Missing until then. */
  readonly read?: CommitId;
}

export const nextNumber = (requests: readonly PullRequest[]): number => Math.max(0, ...requests.map(({ number }) => number)) + 1;

/** The page of a pull request, or the one where a branch gets its pull request. */
export const requestAddress = (which: number | string): string =>
  typeof which === "number" ? `${REQUESTS_SITE}/pulls/${which}` : `${REQUESTS_SITE}/new/${which}`;

export const mergeMessageFor = ({ number, branch, title }: Pick<PullRequest, "number" | "branch" | "title">): string =>
  `Merge branch '${branch}' (pull request #${number})\n\n${title}`;

/** The last build of what the pull request holds now. */
export const buildOf = ({ head }: Pick<PullRequest, "head">, builds: readonly MuleBuild[]): MuleBuild | undefined =>
  builds.findLast(({ commit }) => commit === head);

/** Whether everything on the player's branch is in master already, through a pull request. */
export const isMerged = (state: DeveloperState): boolean =>
  state.requests?.some(({ branch, status, head }) => status === "merged" && branch === currentBranch(state) && head === headOf(state)) ?? false;

/** Why a pull request cannot be merged yet, or null. `conflicts`: null while nobody knows. */
export function whatIsMissing(request: PullRequest, builds: readonly MuleBuild[], conflicts: readonly string[] | null): string | null {
  const build = buildOf(request, builds);
  if (request.status !== "open") {
    return `This pull request is ${request.status}.`;
  }
  if (conflicts && conflicts.length > 0) {
    return `${conflicts.map(fileName).join(", ")} was changed on ${MASTER} too, on the same lines. Bring ${request.branch} up to date with ${MASTER}, decide what stays, and push again.`;
  }
  if (!build || build.status === "waiting" || build.status === "running") {
    return "Build Mule is still testing the branch.";
  }
  if (build.status !== "passed") {
    return "The build of this branch failed. Push a commit that repairs it, and Build Mule tries again.";
  }
  return !request.approved ? "Marcus is still reading." : conflicts === null ? `Looking for conflicts with ${MASTER}.` : null;
}

interface Options {
  readonly game: Game;
  readonly own: OwnData<DeveloperState>;
  readonly repository: Pick<BankRepository, "commitsSince" | "conflictsWithMaster" | "mergeOnServer">;
  whenReady(): Promise<void>;
  /** Runs after the server got a new commit on master. */
  onPushed(commit: CommitInfo): void;
  /** Runs when there is something new to read. */
  onChanged(number: number): void;
}

export function createPullRequests({ game, own, repository, whenReady, onPushed, onChanged }: Options) {
  const all = () => own.getState().requests ?? [];
  const find = (number: number) => all().find((request) => request.number === number);
  const change = (number: number, next: (request: PullRequest) => Partial<PullRequest>) => own.setState({
    ...own.getState(), requests: all().map((request) => request.number === number ? { ...request, ...next(request) } : request),
  });
  const comment = (number: number, news: Omit<RequestComment, "at">) =>
    change(number, ({ comments }) => ({ comments: [...comments, { ...news, at: secondsNow(game.getState()) }] }));

  return {
    openFor: (branch: string) => all().find((request) => request.branch === branch && request.status === "open"),

    /** Returns the new pull request, or why there is none. */
    async open(branch: string, title: string, text: string): Promise<PullRequest | string> {
      await whenReady();
      const state = own.getState();
      const head = commitOf(state, "server", branch);
      if (head === undefined || branch === MASTER) {
        return `The server has no branch ${branch}. Push it first.`;
      }
      const already = this.openFor(branch);
      if (already) {
        return already;
      }
      if ((await repository.commitsSince(state.branches.server, head)).length === 0) {
        return `Everything on ${branch} is already on ${MASTER}.`;
      }
      if (!title.trim()) {
        return "A pull request needs a title.";
      }
      const request: PullRequest = {
        number: nextNumber(all()), branch, title: title.trim(), text: text.trim(), author: game.getState().player.fullName,
        openedAt: secondsNow(game.getState()), head, status: "open", approved: false, comments: [],
      };
      own.setState({ ...own.getState(), requests: [...all(), request] });
      game.send({ type: "pull-request/opened", number: request.number });
      onChanged(request.number);
      return request;
    },

    /** Returns why it was not possible, or null. */
    async merge(number: number): Promise<string | null> {
      await whenReady();
      const request = find(number);
      const missing = request ? whatIsMissing(request, own.getState().builds, await repository.conflictsWithMaster(request.head)) : "There is no such pull request.";
      if (!request || missing) {
        return missing;
      }
      const merged = find(number)?.head === request.head && find(number)?.status === "open"
        ? await repository.mergeOnServer(request.head, mergeMessageFor(request))
        : null;
      if (!merged) {
        return "Something changed in the meantime. Look at it again."; // A push or a coworker was faster.
      }
      change(number, () => ({ status: "merged", merged: { commit: merged.commit, at: secondsNow(game.getState()) } }));
      onPushed(merged);
      game.send({ type: "pull-request/merged", number, commit: merged.commit });
      game.send({ type: "code/pushed", commit: merged.commit });
      return null;
    },

    close(number: number): void {
      if (find(number)?.status === "open") {
        change(number, () => ({ status: "closed" }));
      }
    },

    /** The player answers a comment. */
    reply(number: number, text: string): void {
      if (find(number)?.comments.some(({ replies }) => replies?.includes(text))) {
        change(number, ({ comments }) => ({ comments: comments.map(({ replies: _answered, ...other }) => other) }));
        comment(number, { from: "player", text });
        game.send({ type: "pull-request/replied", number, reply: text });
      }
    },

    start(): void {
      game.listen((event) => {
        if (event.type === "pull-request/commented") {
          const { number, from, text, approves = false, replies = [] } = event;
          comment(number, { from, text, ...approves && { approves }, ...replies.length > 0 && { replies } });
          if (approves) {
            change(number, () => ({ approved: true }));
          }
        } else if (event.type === "code/branch-pushed") {
          const request = this.openFor(event.branch);
          if (request && request.head !== event.commit) {
            change(request.number, () => ({ head: event.commit }));
            onChanged(request.number);
          }
        }
      });
    },
  };
}

export type PullRequests = ReturnType<typeof createPullRequests>;
