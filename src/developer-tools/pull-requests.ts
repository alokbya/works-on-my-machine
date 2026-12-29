// Pull requests (PC-11): the only way into the protected master.
//
//   push a branch ─► its pull request opens ─┬─► Build Mule tests the branch ───┐
//                                            └─► a coworker reads the change ───┴─► merge ─► Build Mule deploys master
//                                                                                              │
//                            the ticket closes, or needs the player again ◄─ solved or not? ◄──┘
//
// One developer has to approve, and never the one who wrote it. Marcus always does (firm rule 3). What he asks comes from
// People and time, as events. He may ask for one change first. Then the player pushes something, or gives a reason to
// leave it, and after either one he approves. A pull request also needs a build that passed and a branch without
// conflicts, because the bank's test site gets whatever is on master. After 5 pm nobody is there to approve. Marcus comes
// in early on Wednesday, and reads and merges what is left, before the standup. An answer that is missing by then does not
// stop him, because he asked too late.

import type { CommitId, SourceFiles } from "../shared/computer.ts";
import type { GameEventOf } from "../shared/events.ts";
import type { MissionId } from "../shared/missions.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { DEVELOPERS, PEOPLE, type PersonId } from "../shared/people.ts";
import { currentMission, REQUESTS_SITE } from "../shared/state.ts";
import { commitOf, currentBranch, headOf, MASTER } from "./branches.ts";
import type { CommitInfo } from "./git/objects.ts";
import { fileName } from "./paths.ts";
import type { BankRepository } from "./repository.ts";
import type { DeveloperState, MuleBuild } from "./state.ts";
import { coworker, secondsNow, storySeconds } from "./story-date.ts";

export interface RequestComment {
  readonly from: PersonId | "player";
  /** Seconds since 1970, as in a commit. */
  readonly at: number;
  readonly text: string;
  readonly approves?: boolean;
  /** The approval waits for a push, or for one of the replies: a reason to leave everything as it is. */
  readonly asksForChange?: boolean;
  /** The place that the comment is about. Missing when it is about the whole change. */
  readonly file?: string;
  readonly line?: number;
  /** What the player can still answer. Missing for most comments, and after an answer. */
  readonly replies?: readonly string[];
}

/** Everything that is missing on some days is missing on those from the first version of PC-11. */
export interface PullRequest {
  readonly number: number;
  /** Which of the bank's programs it changes. */
  readonly repository?: string;
  readonly branch: string;
  readonly title: string;
  readonly text: string;
  /** Full name of whoever wrote it. */
  readonly author: string;
  /** Who may approve it. */
  readonly reviewers?: readonly PersonId[];
  /** The ticket that closes when the merged code solves it. Also missing when the change is for no ticket. */
  readonly ticket?: MissionId;
  readonly openedAt: number;
  /** The last commit of the branch on the server, or the one that was merged. */
  readonly head: CommitId;
  readonly status: "open" | "merged" | "closed";
  /** `by`: missing when the author did it. */
  readonly merged?: { readonly commit: CommitId; readonly at: number; readonly by?: PersonId };
  readonly comments: readonly RequestComment[];
  /** The commit that Marcus has read. Missing until then. */
  readonly read?: CommitId;
  /** Why Marcus did not merge it on Wednesday morning. */
  readonly left?: "build" | "conflict";
}

export const REPOSITORY = "customer-lookup";
export const APPROVALS_NEEDED = 1;

export const nextNumber = (requests: readonly PullRequest[]): number => Math.max(0, ...requests.map(({ number }) => number)) + 1;

/** The page of a pull request. */
export const requestAddress = (number: number): string => `${REQUESTS_SITE}/pulls/${number}`;

export const mergeMessageFor = ({ number, branch, title }: Pick<PullRequest, "number" | "branch" | "title">): string =>
  `Merge branch '${branch}' (pull request #${number})\n\n${title}`;

/** Nobody approves what they wrote themselves. */
export const reviewersFor = (author: string): PersonId[] => DEVELOPERS.filter((id) => PEOPLE[id].name !== author);

/** The coworkers who have approved it. */
export const approvalsOf = ({ author, comments }: Pick<PullRequest, "author" | "comments">): PersonId[] =>
  [...new Set(comments.flatMap(({ from, approves }) => approves && from !== "player" && PEOPLE[from].name !== author ? [from] : []))];

/** After a push, nobody waits for the player's answer to a requested change anymore. Whatever the push does, it is the answer. */
const withoutRequest = (comments: readonly RequestComment[]): RequestComment[] =>
  comments.map(({ replies, ...comment }) => replies && !comment.asksForChange ? { ...comment, replies } : comment);

/** The change that somebody asks for before the approval. Without replies, the player has answered, or pushed something. */
export const askedChange = (request: Pick<PullRequest, "author" | "comments">): RequestComment | undefined =>
  approvalsOf(request).length < APPROVALS_NEEDED ? request.comments.findLast(({ asksForChange }) => asksForChange) : undefined;

/** Where a comment belongs, such as "CustomerList.tsx, line 12". */
export const placeOf = ({ file, line }: Pick<RequestComment, "file" | "line">): string | undefined =>
  file && `${fileName(file)}${line ? `, line ${line}` : ""}`;

/** The last build of what the pull request holds now. */
export const buildOf = ({ head }: Pick<PullRequest, "head">, builds: readonly MuleBuild[]): MuleBuild | undefined =>
  builds.findLast(({ commit }) => commit === head);

export const isBuilding = (build: MuleBuild | undefined): boolean => !build || build.status === "waiting" || build.status === "running";

/** Whether everything on the player's branch is in master already, through a pull request. */
export const isMerged = (state: DeveloperState): boolean =>
  state.requests?.some(({ branch, status, head }) => status === "merged" && branch === currentBranch(state) && head === headOf(state)) ?? false;

/** What happens after a push. */
export const whoReads = (isLate: boolean): string => isLate ? "Build Mule tests it, and Marcus reads it early tomorrow" : "Build Mule tests it, and Marcus reads it";

export const READER_IS_GONE = "Everybody has gone home. Marcus is in early tomorrow. He reads what is open and merges it, before the standup.";

/** Why a pull request cannot be merged yet, or null. `conflicts`: null while nobody knows. `isLate`: after 5 pm. */
export function whatIsMissing(request: PullRequest, builds: readonly MuleBuild[], conflicts: readonly string[] | null, isLate: boolean): string | null {
  const build = buildOf(request, builds);
  if (request.status !== "open") {
    return `This pull request is ${request.status}.`;
  }
  if (conflicts && conflicts.length > 0) {
    return `${conflicts.map(fileName).join(", ")} was changed on ${MASTER} too, on the same lines. Bring ${request.branch} up to date with ${MASTER}, decide what stays, and push again.`;
  }
  if (build && !isBuilding(build) && build.status !== "passed") {
    return "The build of this branch failed. Push a commit that repairs it, and Build Mule tries again.";
  }
  if (askedChange(request)?.replies) {
    return `Marcus asks for a change. Push one to ${request.branch}, or say why it stays as it is.${isLate ? " He has gone home, so it can wait: tomorrow at seven he approves it either way." : ""}`;
  }
  if (isBuilding(build)) {
    return "Build Mule is still testing the branch.";
  }
  if (approvalsOf(request).length < APPROVALS_NEEDED) {
    return isLate ? READER_IS_GONE : askedChange(request) ? "Marcus is looking at it again." : "Marcus is still reading.";
  }
  return conflicts === null ? `Looking for conflicts with ${MASTER}.` : null;
}

export interface Check {
  readonly is: "ok" | "no" | "wait";
  readonly text: string;
}

/** What a pull request needs before the merge, for the page and for `hitch show`. */
export function checksOf(request: PullRequest, builds: readonly MuleBuild[], conflicts: readonly string[] | null, isLate: boolean): Check[] {
  const build = buildOf(request, builds);
  const approvals = approvalsOf(request);
  const asked = askedChange(request);
  return [
    !build || isBuilding(build) ? { is: "wait", text: "Build Mule is testing the branch." }
      : build.status === "passed" ? { is: "ok", text: `Build #${build.number} passed.` }
        : { is: "no", text: `Build #${build.number} failed. Build Mule has the log.` },
    approvals.length >= APPROVALS_NEEDED ? { is: "ok", text: `${approvals.map((id) => PEOPLE[id].name).join(" and ")} approved the change.` }
      : asked?.replies ? { is: "no", text: "Marcus asks for a change." }
      : asked && !isLate ? { is: "wait", text: "Marcus is looking at it again." }
      : { is: "wait", text: isLate ? "Nobody has approved it yet, and everybody has gone home." : "Marcus is reading the change. One approval is enough, but it cannot be your own." },
    !conflicts ? { is: "wait", text: `Looking for conflicts with ${MASTER}.` }
      : conflicts.length > 0 ? { is: "no", text: `Conflicts with ${MASTER} in ${conflicts.map(fileName).join(", ")}.` }
        : { is: "ok", text: `No conflicts with ${MASTER}.` },
  ];
}

/** What Marcus writes on Wednesday, when he approves and merges. */
function morningWords(request: PullRequest): string {
  const asked = request.comments.findLast(({ asksForChange }) => asksForChange);
  return !asked ? "Read it at seven, when nobody asks me anything. Approved, and I'll merge it, too."
    : asked.replies ? "I asked for a change yesterday, and then it was five. That's my timing and not your ticket's problem. Approved as it is, and I'll merge it, too."
      : request.comments.at(-1)?.from === "player" ? "I read your reason with my first coffee. Approved, and I'll merge it, too."
        : "You pushed something after I asked, so I looked again at seven. Approved, and I'll merge it, too.";
}

/** Marcus's Wednesday, in minutes since midnight. */
const MARCUS_COMES_IN = 7 * 60 + 5;
const FOR_EACH_REQUEST = 12;
/** Real time. The standup does not wait longer than this for a compiler that did not load. */
const MORNING_ENDS_MS = 60_000;

interface Options {
  readonly game: Game;
  readonly own: OwnData<DeveloperState>;
  readonly repository: Pick<BankRepository, "git" | "commitsSince" | "conflictsWithMaster" | "mergeOnServer">;
  whenReady(): Promise<void>;
  /** Runs after the server got a new commit on master. */
  onPushed(commit: CommitInfo, mission: MissionId | undefined): void;
  /** Runs when there is something new to read. */
  onChanged(number: number): void;
  /** Finishes what Build Mule still has to do, without the clock. */
  finishBuilds(): Promise<void>;
}

export function createPullRequests({ game, own, repository, whenReady, onPushed, onChanged, finishBuilds }: Options) {
  const all = () => own.getState().requests ?? [];
  const find = (number: number) => all().find((request) => request.number === number);
  const openFor = (branch: string) => all().find((request) => request.branch === branch && request.status === "open");
  const change = (number: number, next: (request: PullRequest) => Partial<PullRequest>) => own.setState({
    ...own.getState(), requests: all().map((request) => request.number === number ? { ...request, ...next(request) } : request),
  });
  const comment = (number: number, news: Omit<RequestComment, "at">, at = secondsNow(game.getState())) =>
    change(number, ({ comments }) => ({ comments: [...comments, { ...news, at }] }));
  const isLate = () => game.getState().story.stage === "late";

  const isOpen = (id: MissionId) => game.getState().missions[id].status === "open";

  /** The tickets whose number is in a text, such as "TP-1041" in "tp-1041-second-try". */
  function ticketsIn(text: string): MissionId[] {
    const { today, missions } = game.getState();
    return today.filter((id) => {
      const number = game.missions[id]?.ticket.number;
      return number && missions[id].status !== "waiting" && new RegExp(`(?<![a-z0-9])${number}(?!\\d)`, "i").test(text);
    });
  }

  /** The ticket that a change is for: one whose number is in the texts, open if possible, or else the one that the player works on. */
  function ticketFor(texts: readonly string[]): MissionId | undefined {
    const named = texts.flatMap(ticketsIn);
    return named.find(isOpen) ?? named[0] ?? currentMission(game.getState());
  }

  /** The open ticket that a commit on a branch is for. */
  function ticketOf(branch: string): MissionId | undefined {
    const known = all().findLast((request) => request.branch === branch)?.ticket ?? ticketsIn(branch)[0];
    return known && isOpen(known) ? known : currentMission(game.getState());
  }

  /** Opens a pull request, or the closed one of the same branch again. `news`: the commits that master does not have, newest first. */
  function openWith(branch: string, head: CommitId, news: readonly CommitInfo[]): PullRequest {
    const closed = all().findLast((request) => request.branch === branch && request.status === "closed");
    // The first commit usually says what the branch is for. A merge from master never does.
    const commits = news.filter(({ parents }) => parents.length < 2).toReversed();
    const [title = branch, ...text] = (commits[0] ?? news.at(-1))?.message.trim().split("\n") ?? [];
    const author = game.getState().player.fullName;
    const ticket = ticketFor([branch, ...commits.map(({ message }) => message)]);
    const request: PullRequest = closed ? { ...closed, head, status: "open", comments: closed.head === head ? closed.comments : withoutRequest(closed.comments) } : {
      number: nextNumber(all()), repository: REPOSITORY, branch, title, text: text.join("\n").trim(), author,
      reviewers: reviewersFor(author), ...ticket && { ticket }, openedAt: secondsNow(game.getState()), head, status: "open", comments: [],
    };
    own.setState({ ...own.getState(), requests: [...all().filter(({ number }) => number !== request.number), request].sort((one, other) => one.number - other.number) });
    game.send({ type: "pull-request/opened", number: request.number });
    if (request.read !== head) {
      onChanged(request.number);
    }
    return request;
  }

  const inReview = ({ ticket }: PullRequest) => ticket && game.send({ type: "mission/in-review", mission: ticket });

  /** Marcus merges, or the player. Null when a push or a coworker was faster. */
  async function mergeNow(request: PullRequest, marcus?: { readonly at: number }): Promise<CommitInfo | null> {
    const isSame = () => find(request.number)?.head === request.head && find(request.number)?.status === "open";
    const merged = isSame() ? await repository.mergeOnServer(request.head, mergeMessageFor(request), marcus && coworker("marcus", marcus.at)) : null;
    if (!merged) {
      return null;
    }
    const about = { commit: merged.commit, ...request.ticket && { mission: request.ticket } };
    change(request.number, () => ({ status: "merged", merged: { commit: merged.commit, at: marcus?.at ?? secondsNow(game.getState()), ...marcus && { by: "marcus" as const } } }));
    onPushed(merged, request.ticket);
    game.send({ type: "pull-request/merged", number: request.number, commit: merged.commit });
    game.send({ type: "code/pushed", ...about });
    return merged;
  }

  /** Closes the tickets of merged pull requests that the code on the test site solves. */
  function closeTickets(): void {
    for (const ticket of new Set(all().flatMap(({ status, ticket: id }) => status === "merged" && id ? [id] : []))) {
      if (isOpen(ticket) && game.getState().missions[ticket].solved) {
        game.send({ type: "mission/ticket-closed", mission: ticket });
      }
    }
  }

  /** The ticket needs the player again, unless it has another pull request that is on its way. */
  function giveBack({ number, ticket }: PullRequest, because: GameEventOf<"mission/needs-work">["because"]): void {
    if (ticket && !all().some((other) => other.ticket === ticket && other.status === "open" && other.number !== number)) {
      const reopened = isOpen(ticket) && game.getState().missions[ticket].closedEarly === true && because !== "build";
      game.send({ type: "mission/needs-work", mission: ticket, because, ...reopened && { reopened } });
    }
  }

  // Wednesday, before the standup

  type Morning = Extract<Parameters<Game["send"]>[0], { type: "pull-request/morning-over" }>;

  /** Reads and merges what is left, the oldest one first. Each merge changes what the next one can conflict with. */
  async function readInTheMorning(isOver: () => boolean): Promise<void> {
    await whenReady();
    await finishBuilds();
    let at = MARCUS_COMES_IN;
    for (const { number } of all().filter(({ status }) => status === "open")) {
      const request = find(number)!;
      const seconds = storySeconds(18, at += FOR_EACH_REQUEST);
      const conflicts = await repository.conflictsWithMaster(request.head);
      if (isOver()) {
        return;
      }
      if (buildOf(request, own.getState().builds)?.status !== "passed") {
        change(number, () => ({ left: "build" }));
      } else if (conflicts.length > 0) {
        change(number, () => ({ left: "conflict" }));
      } else {
        if (approvalsOf(request).length < APPROVALS_NEEDED) {
          comment(number, { from: "marcus", text: morningWords(request), approves: true }, seconds);
        }
        await mergeNow(find(number)!, { at: seconds });
        await finishBuilds();
      }
    }
  }

  async function morning(): Promise<void> {
    const { refs, builds } = own.getState();
    const { today } = game.getState();
    const isClosedEarly = (id: MissionId) => isOpen(id) && game.getState().missions[id].closedEarly === true;
    const closedEarly = today.filter(isClosedEarly);
    const hasWork = refs && (all().some(({ status }) => status === "open") || builds.some(isBuilding));
    let isOver = false;
    if (hasWork) {
      await Promise.race([
        readInTheMorning(() => isOver).catch((error: unknown) => console.warn("Marcus could not read everything.", error)),
        new Promise((resolve) => { setTimeout(resolve, MORNING_ENDS_MS); }),
      ]);
    }
    isOver = true;
    closeTickets();
    for (const mission of today.filter(isClosedEarly)) {
      game.send({ type: "mission/needs-work", mission, because: "not merged", reopened: true }); // It counts only after a merge.
    }
    const about = ({ number, ticket }: PullRequest) => ({ number, mission: ticket ?? null });
    const reopened = closedEarly.filter(isOpen);
    const event: Morning = {
      type: "pull-request/morning-over",
      merged: all().filter(({ merged }) => merged?.by === "marcus").map(about),
      left: all().filter(({ status }) => status === "open").map((request) => ({ ...about(request), because: request.left ?? "no time" })),
      ...reopened.length > 0 && { reopened },
    };
    own.setState({ ...own.getState(), morningIsOver: true });
    game.send(event);
  }

  return {
    openFor,
    ticketOf,

    /** The one that the player most likely means: of the current branch, open or not. */
    current: (): PullRequest | undefined => openFor(currentBranch(own.getState())) ?? all().findLast(({ branch }) => branch === currentBranch(own.getState())),

    /** Runs after a push to a branch, before anybody hears of it. `news`: the commits that master does not have, newest first. */
    pushed(branch: string, head: CommitId, news: readonly CommitInfo[]): void {
      const request = openFor(branch);
      if (request) {
        if (request.head !== head) {
          change(request.number, ({ comments }) => ({ head, comments: withoutRequest(comments) }));
          onChanged(request.number);
        }
        inReview(request);
      } else if (news.length > 0) {
        inReview(openWith(branch, head, news));
      }
    },

    /** What a pull request would bring into master, or has brought there. */
    async compare({ head, merged }: PullRequest): Promise<{ readonly commits: readonly CommitInfo[]; readonly before: SourceFiles; readonly after: SourceFiles }> {
      await whenReady();
      const { server } = own.getState().branches;
      const { log, mergeBase, filesAt } = await repository.git();
      // After the merge, the change is what the merge did to master.
      const older = merged ? (await log(merged.commit, 1))[0]!.parents[0]! : server;
      const base = merged ? older : await mergeBase(server, head) ?? server;
      const [commits, before, after] = await Promise.all([repository.commitsSince(older, head), filesAt(base), filesAt(merged?.commit ?? head)]);
      return { commits, before, after };
    },

    /** For a branch whose pull request was closed. Returns why it was not possible, or the pull request. */
    async open(branch: string): Promise<PullRequest | string> {
      await whenReady();
      const state = own.getState();
      const head = commitOf(state, "server", branch);
      if (head === undefined || branch === MASTER) {
        return `The server has no branch ${branch}. Push it, and it gets a pull request.`;
      }
      const already = openFor(branch);
      if (already) {
        return already;
      }
      const news = await repository.commitsSince(state.branches.server, head);
      if (news.length === 0) {
        return `Everything on ${branch} is already on ${MASTER}.`;
      }
      const request = openFor(branch) ?? openWith(branch, head, news);
      inReview(request);
      return request;
    },

    /** Returns why it was not possible, or null. */
    async merge(number: number): Promise<string | null> {
      await whenReady();
      const request = find(number);
      const missing: string | null = request
        ? whatIsMissing(request, own.getState().builds, await repository.conflictsWithMaster(request.head), isLate())
        : `There is no pull request #${number}.`;
      if (!request || missing) {
        return missing;
      }
      return await mergeNow(request) ? null : "Something changed in the meantime. Look at it again.";
    },

    close(number: number): void {
      const request = find(number);
      if (request?.status === "open") {
        change(number, () => ({ status: "closed" }));
        giveBack(request, "closed");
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
        switch (event.type) {
          case "pull-request/commented": {
            const { number, from, text, approves = false, asksForChange = false, file, line, replies = [] } = event;
            comment(number, {
              from, text, ...approves && { approves }, ...asksForChange && { asksForChange }, ...file && { file }, ...line && { line }, ...replies.length > 0 && { replies },
            });
            break;
          }
          case "build-mule/finished": {
            const request = all().find(({ head, merged, status }) => merged ? merged.commit === event.commit : status === "open" && head === event.commit);
            if (request && event.outcome !== "passed") {
              giveBack(request, request.merged ? "master" : "build");
            }
            break;
          }
          case "site/deployed": {
            closeTickets();
            const request = all().find(({ merged }) => merged?.commit === event.commit);
            if (request?.ticket && !event.solved.includes(request.ticket)) {
              giveBack(request, event.untested?.includes(request.ticket) ? "no test" : "not solved");
            }
            break;
          }
          case "story/stayed-late":
            closeTickets(); // Nothing closes during the choice at 5 pm.
            break;
          case "story/left-office":
            void morning();
            break;
        }
      });
      // A pull request from the first version of PC-11 does not know its ticket.
      for (const { number, branch, title } of all().filter(({ status, repository: known }) => status === "open" && !known)) {
        const ticket = ticketFor([branch, title]);
        change(number, () => ({ repository: REPOSITORY, ...ticket && { ticket } }));
      }
      if (game.getState().story.stage === "final-standup" && !own.getState().morningIsOver) {
        setTimeout(() => void morning()); // A reload came before he was done. The other folders are not listening yet.
      }
    },
  };
}

export type PullRequests = ReturnType<typeof createPullRequests>;
