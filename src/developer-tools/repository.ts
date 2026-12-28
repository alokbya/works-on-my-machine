// The bank's Git repository: the player's copy, and the server's copy that coworkers and Build Mule share.
// Both use the same store of objects. Only the branches in the state say who has which commit (branches.ts).

import type { CommitId, Repository, SourceFiles } from "../shared/computer.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { MissionId } from "../shared/missions.ts";
import type { PersonId } from "../shared/people.ts";
import {
  carryOver, commitOf, currentBranch, fetched, headOf, type InTheWay, isBranchName, MASTER, type Refs, upstreamOf, withBranch,
} from "./branches.ts";
import { hasMarks } from "./git/conflicts.ts";
import type { Author, CommitInfo, GitObjects } from "./git/objects.ts";
import { fileName } from "./paths.ts";
import { mergeMessageFor, nextNumber, REPOSITORY, reviewersFor, whoReads } from "./pull-requests.ts";
import { changedFiles, type DeveloperState, without } from "./state.ts";
import { authorOf, coworker, secondsNow } from "./story-date.ts";

/** What a command did, for a tool that has its own words for it. */
export type GitOutcome =
  | "committed" | "pushed" | "fast-forward" | "merged" | "conflicts" | "nothing new"
  | "no message" | "merge not finished" | "changes in the way" | "behind" | "failed"
  // PC-11
  | "protected" | "no upstream" | "switched" | "deleted" | "not merged" | "bad name";

export interface GitAnswer {
  /** What happened, in plain words. */
  readonly text: string;
  readonly good: boolean;
  /**
   * The button that goes on from here. "decide": the conflicts, and the answer is out of date once they are decided.
   * "branch": a new branch. "request": a pull request.
   */
  readonly next: "commit" | "pull" | "push" | "decide" | "branch" | "request" | null;
  readonly outcome: GitOutcome;
  /** The branches when the command started. */
  readonly before: Refs;
  /** Only after "changes in the way" on the way to another branch. */
  readonly inTheWay?: InTheWay;
}

/** The two sides of a conflict, for the player who has to choose. */
export interface Sides {
  /** The file before both changed it. */
  readonly base: string;
  /** The commits on each side that changed the file, newest first. */
  readonly ours: readonly CommitInfo[];
  readonly theirs: readonly CommitInfo[];
}

/** Git's own message for a merge. The player can write a better one. */
export const MERGE_MESSAGE = "Merge branch 'master' of the server";

const answers = ({ branches, refs }: Refs, before: Refs = { branches, ...refs && { refs } }) => ({
  good: (outcome: GitOutcome, text: string, next: GitAnswer["next"] = null): GitAnswer => ({ text, good: true, next, outcome, before }),
  bad: (outcome: GitOutcome, text: string, next: GitAnswer["next"] = null): GitAnswer => ({ text, good: false, next, outcome, before }),
});
const count = (number: number, noun: string) => `${number} ${noun}${number === 1 ? "" : "s"}`;

function names(commits: readonly CommitInfo[]): string {
  return [...new Set(commits.map(({ author }) => author.name))].join(" and ");
}

/** Without the merges, which only put other commits together. */
const withoutMerges = (commits: readonly CommitInfo[]) => {
  const own = commits.filter(({ parents }) => parents.length < 2);
  return own.length > 0 ? own : commits;
};

export interface PushOptions {
  /** One of the player's branches. Without it, the current one. */
  readonly branch?: string;
  /** Remembers which branch on the server belongs to this one, as `git push -u` does. */
  readonly connect?: boolean;
  readonly force?: boolean;
  /** Does it even where Studio would rather say that something is missing. */
  readonly anyway?: boolean;
}

interface Options {
  readonly game: Game;
  readonly own: OwnData<DeveloperState>;
  whenReady(): Promise<void>;
  /** Runs after the server got a new commit. Without a branch, it is on master. */
  onPushed(commit: CommitInfo, branch?: string, mission?: MissionId): void;
  /** PC-11: runs after a push to a branch, before the event. `news`: the commits that master does not have, newest first. */
  onBranchPushed(branch: string, head: CommitId, news: readonly CommitInfo[]): void;
  /** PC-11: runs after a branch is gone from the server. */
  onDeleted(branch: string): void;
  /** PC-11: the ticket that a branch is for. */
  ticketOf(branch: string): MissionId | undefined;
}

/**
 * Days from before the bank had projects keep all of its pages in one folder. A coworker's new page has to replace the old
 * one there. Otherwise the player could not finish that day.
 */
export function fitToLayout(files: SourceFiles, changes: SourceFiles): SourceFiles {
  if (Object.keys(files).some((path) => path.endsWith(".csproj"))) {
    return changes;
  }
  const pages = /^src\/CustomerLookup\.Pages\/(pages|components)\//;
  return Object.fromEntries(Object.entries(changes).map(([path, text]) =>
    pages.test(path) ? [path.replace(pages, ""), text.replaceAll('"../components/', '"./')] : [path, text]));
}

/** In seconds: how long a coworker's pull request was open before it was merged. */
const COWORKER_WAITED = 6 * 60;

export function createRepository({ game, own, whenReady, onPushed, onBranchPushed, onDeleted, ticketOf }: Options) {
  let objects: Promise<GitObjects> | undefined;
  /** isomorphic-git is large, so it loads after the first screen. */
  const git = () => objects ??= import("./git/objects.ts").then(({ createGitObjects }) => createGitObjects(own.files));
  const update = (change: Partial<DeveloperState>) => own.setState({ ...own.getState(), ...change });
  const player = (): Author => authorOf({ name: game.getState().player.fullName }, secondsNow(game.getState()));

  // One thing at a time. Otherwise a coworker's push could land in the middle of the player's.
  let queue: Promise<unknown> = Promise.resolve();
  function oneAtATime<Value>(action: () => Promise<Value>): Promise<Value> {
    const result = queue.then(whenReady).then(action);
    queue = result.catch(() => {});
    return result;
  }

  /** The commits that `commit` has and `older` does not have, newest first. */
  async function commitsSince(older: CommitId, commit: CommitId): Promise<CommitInfo[]> {
    const { log, contains } = await git();
    const result: CommitInfo[] = [];
    for (const info of await log(commit)) {
      if (!await contains(older, info.commit)) {
        result.push(info);
      }
    }
    return result;
  }

  /** Commits what the terminal has staged. Without `staged`, every change goes into the commit, as in Studio. */
  const commit = (message: string, staged?: SourceFiles) => oneAtATime(async (): Promise<GitAnswer> => {
    const { committed, merge } = own.getState();
    const files = staged ?? own.getState().files;
    const { good, bad } = answers(own.getState());
    if (!message.trim()) {
      return bad("no message", "Write a commit message first. Say what you changed, and why.");
    }
    if (!merge && changedFiles({ files, committed }).length === 0) {
      return bad("nothing new", "There is nothing to commit. No file has changed since the last commit.");
    }
    // In the terminal, `git add` says that a conflict is decided, whatever the file looks like. Git believes it, too.
    const unfinished = staged ? [] : merge?.conflicts.filter((path) => hasMarks(files[path] ?? "")) ?? [];
    if (unfinished.length > 0) {
      return bad("merge not finished", `${unfinished.map(fileName).join(", ")} still has conflict markers (<<<<<<<, ======= and >>>>>>>). Decide every conflict first. Then the markers are gone, and you can commit.`, "decide");
    }
    const head = headOf(own.getState());
    const branch = currentBranch(own.getState());
    const id = await (await git()).commit(files, merge ? [head, merge.theirs] : [head], message, player());
    // The player may have typed while Git was writing. Those changes stay, and belong to the next commit.
    update({ committed: files, staged: null, merge: null, ...withBranch(own.getState(), "local", branch, id) });
    game.send({ type: "code/committed", commit: id, ...missionOf(branch) });
    return isProtected(branch)
      ? good("committed", `Committed ${id.slice(0, 7)} on your computer, on ${MASTER}. The server's ${MASTER} is protected, so make a branch before you push. This commit comes along.`, "branch")
      : good("committed", `Committed ${id.slice(0, 7)} on your computer. Push it to share it.`, "push");
  });

  /** For an event. On a day without branches, nobody can say it. */
  function missionOf(branch: string): { readonly mission?: MissionId } {
    const mission = own.getState().refs && ticketOf(branch);
    return mission ? { mission } : {};
  }

  /** PC-11: whether the server refuses a push to this branch. */
  const isProtected = (branch: string) => branch === MASTER && own.getState().refs !== undefined;

  const push = ({ branch = currentBranch(own.getState()), connect = true, force = false, anyway = false }: PushOptions = {}) => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    const { log, contains } = await git();
    const { good, bad } = answers(state);
    const mine = commitOf(state, "local", branch);
    const theirs = commitOf(state, "server", branch);
    if (mine === undefined) {
      return bad("failed", `There is no branch ${branch}.`);
    }
    if (state.merge && !anyway) {
      return bad("merge not finished", "You are in the middle of a merge. Commit it first, then push.", "commit");
    }
    const uncommitted = changedFiles(state).length > 0;
    if (mine === theirs) {
      connect && remember(branch);
      return bad("nothing new", uncommitted
        ? "There is nothing to push. Your changes are not committed yet, and Git only pushes commits."
        : "There is nothing to push. The server already has all your commits.", uncommitted ? "commit" : null);
    }
    if (isProtected(branch)) {
      return await contains(state.branches.server, mine)
        ? bad("behind", `There is nothing to push. The server's ${MASTER} has everything that yours has, and more. Pull to get it.`, "pull")
        : bad("protected", `The server refused your push. ${MASTER} is protected, and only a pull request changes it. Nothing is lost: make a branch, and your commits come along.`, "branch");
    }
    if (theirs !== undefined && !force && !await contains(mine, theirs)) {
      const missing = await commitsSince(mine, theirs);
      return bad("behind", `The server refused your push, because it has ${count(missing.length, "commit")} by ${names(missing)} that you do not have yet. Nothing is lost. Pull first, then push again.`, "pull");
    }
    const sent = await commitsSince(theirs ?? state.branches.server, mine);
    if (sent.length === 0 && !anyway) {
      return bad("nothing new", `There is nothing to push. ${branch} has no commit of its own yet.`, uncommitted ? "commit" : null);
    }
    const [latest] = await log(mine, 1);
    update(withBranch(withBranch(own.getState(), "server", branch, mine), "tracked", branch, mine));
    if (branch === MASTER) {
      onPushed(latest!);
      game.send({ type: "code/pushed", commit: mine });
      return good("pushed", `Pushed ${count(sent.length, "commit")}. Build Mule takes over from here.`);
    }
    connect && remember(branch);
    const requestNow = () => own.getState().requests?.find((other) => other.branch === branch && other.status === "open");
    const had = requestNow();
    if (sent.length > 0 || theirs !== undefined) { // A new branch without a commit has nothing in it yet.
      onBranchPushed(branch, mine, await commitsSince(own.getState().branches.server, mine));
      const request = requestNow();
      const mission = request ? request.ticket : ticketOf(branch);
      if (sent.length > 0) {
        onPushed(latest!, branch, mission);
      }
      game.send({ type: "code/branch-pushed", branch, commit: mine, ...mission && { mission } });
    }
    const request = requestNow();
    const pushed = `Pushed ${count(sent.length, "commit")}`;
    return !request ? good("pushed", `${pushed} to ${branch}.`)
      : had ? good("pushed", `${pushed}. Pull request #${request.number} has the new version, and Build Mule tests it.`, "request")
        : good("pushed", `${pushed}, and pull request #${request.number} is open. ${whoReads(game.getState().story.stage === "late")}.`, "request");
  });

  /** PC-11: remembers the branch on the server that has the same name. */
  function remember(branch: string): void {
    const { refs } = own.getState();
    if (refs && branch !== MASTER && !refs.upstream.includes(branch)) {
      update({ refs: { ...refs, upstream: [...refs.upstream, branch] } });
    }
  }

  interface Incoming {
    readonly commit: CommitId;
    /** For the marks of a conflict, such as "origin/master". */
    readonly from: string;
    readonly message: string;
    /** Whether the player's branch may simply move on to the other commit. */
    readonly fastForward?: boolean;
    readonly before: Refs;
  }

  /** Brings other commits into the branch that the player works on. */
  async function bringIn({ commit: theirs, from, message, fastForward = true, before }: Incoming): Promise<GitAnswer> {
    const state = own.getState();
    const branch = currentBranch(state);
    const head = headOf(state);
    const { contains, filesAt, merge, commit: write } = await git();
    const { good, bad } = answers(before);
    if (await contains(head, theirs)) {
      return good("nothing new", "You already have everything that is on the server.");
    }
    if (changedFiles(state).length > 0 || state.staged) {
      return bad("changes in the way", "The server has something new, but you have changes that are not committed. Commit them first, so that the pull cannot overwrite them.", "commit");
    }
    const news = withoutMerges(await commitsSince(head, theirs));
    const arrived = `Pulled ${count(news.length, "commit")} by ${names(news)}`;
    // Somebody else's work, or only another branch of the player.
    const heard = (conflicts: boolean) => news.some(({ author }) => author.name !== player().name) && game.send({ type: "code/pulled", conflicts });
    const share = isProtected(branch) ? null : "push";
    if (fastForward && await contains(theirs, head)) {
      const files = await filesAt(theirs);
      update({ files, committed: files, ...withBranch(own.getState(), "local", branch, theirs) });
      heard(false);
      return good("fast-forward", `${arrived}.`);
    }
    const labels = { ours: branch, theirs: from };
    const result = await merge(head, theirs, player(), labels);
    if (result.kind === "merged") {
      const id = await write(result.files, [head, theirs], message, player());
      update({ files: result.files, committed: result.files, ...withBranch(own.getState(), "local", branch, id) });
      heard(false);
      return good("merged", `${arrived}, and merged them with yours. Push to share the result.`, share);
    }
    update({
      files: result.files,
      staged: without(result.files, result.conflicts),
      merge: { theirs, conflicts: result.conflicts, decisions: {}, ...state.refs && { from, message } },
    });
    heard(true);
    return bad("conflicts", `${arrived}, but you both changed the same lines in ${result.conflicts.map(fileName).join(", ")}. Nothing is broken. Git only needs somebody to decide what stays.`, "decide");
  }

  const unfinished = (state: DeveloperState) =>
    answers(state).bad("merge not finished", "You are in the middle of a merge. Commit it first, then pull.", "commit");

  /** Asks the server first, and then brings in one of its branches. Without `from`, it is the one that belongs to the player's. */
  const pull = (mergeMessage = MERGE_MESSAGE, from?: string) => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    if (state.merge) {
      return unfinished(state);
    }
    update(fetched(state));
    const name = from ?? upstreamOf(state, currentBranch(state));
    const commit = name === null ? undefined : commitOf(state, "server", name);
    return commit === undefined
      ? answers(state).bad("no upstream", "The server does not have this branch yet. Push it first.", "push")
      : bringIn({ commit, from: `origin/${name}`, message: mergeMessage, before: state });
  });

  /** PC-11: brings the player's branch up to date with the server's master. */
  const updateFromMaster = () => pull(`${MERGE_MESSAGE} into ${currentBranch(own.getState())}`, MASTER);

  /** PC-11: brings any commit that the player's computer knows into the current branch, as `git merge` does. */
  const merge = (from: string, commit: CommitId, message: string, fastForward: boolean) => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    return state.merge ? unfinished(state) : bringIn({ commit, from, message, fastForward, before: state });
  });

  /** PC-11: goes to another branch, or to a new one that begins at `start`. What is not committed comes along. */
  async function goTo(name: string, start?: CommitId): Promise<GitAnswer> {
    const state = own.getState();
    const { refs } = state;
    const { good, bad } = answers(state);
    const commit = start ?? commitOf(state, "local", name);
    if (!refs || commit === undefined) {
      return bad("failed", `There is no branch ${name}.`);
    }
    if (state.merge) {
      return bad("merge not finished", "You are in the middle of a merge. Commit it first, then change the branch.", "commit");
    }
    const committed = await (await git()).filesAt(commit);
    const next = carryOver(own.getState(), committed);
    if (!("files" in next)) {
      const paths = [...next.changed, ...next.untracked].map(fileName).join(", ");
      return { ...bad("changes in the way", `${paths} is different on ${name}, and your changes are not committed. Commit them first, so that nothing is lost.`, "commit"), inTheWay: next };
    }
    const moved = start === undefined ? own.getState() : withBranch(own.getState(), "local", name, start);
    update({
      ...next, committed, branches: moved.branches,
      refs: { ...moved.refs!, current: name, previous: name === refs.current ? refs.previous : refs.current },
    });
    return good("switched", start === undefined ? `You are on ${name} now.` : `You are on ${name} now, a new branch.`);
  }

  const badName = (state: DeveloperState, name: string): GitAnswer | null => {
    const { bad } = answers(state);
    return !isBranchName(name) ? bad("bad name", `"${name}" cannot be the name of a branch. Letters, digits and "-" always work.`)
      : commitOf(state, "local", name) ? bad("bad name", `There is already a branch ${name}.`)
        : null;
  };

  /**
   * PC-11: the new branch of Studio. It begins at the server's newest master. Only commits that are on the player's
   * master by mistake come along, and so does everything when the newest master would be in the way of the changes.
   */
  const startBranch = (name: string) => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    const wrong = badName(state, name);
    if (wrong) {
      return wrong;
    }
    update(fetched(state, true));
    const head = headOf(state);
    const isOnMaster = currentBranch(state) === MASTER;
    if (isOnMaster && !await (await git()).contains(state.branches.server, head)) {
      const answer = await goTo(name, head);
      return answer.good ? { ...answer, text: `${answer.text} Your commits came along.`, next: "push" } : answer;
    }
    const answer = await goTo(name, state.branches.server);
    if (answer.good || !isOnMaster || answer.outcome !== "changes in the way") {
      return answer.good ? { ...answer, text: `${answer.text} It begins at the newest ${MASTER}.` } : answer;
    }
    return goTo(name, head);
  });

  /** PC-11. `git branch <name>` only makes the branch, and stays where it is. */
  const createBranch = (name: string, start: CommitId) => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    const wrong = badName(state, name);
    if (!wrong) {
      update(withBranch(state, "local", name, start));
    }
    return wrong ?? answers(state).good("switched", `There is a new branch ${name}.`);
  });

  /** PC-11: takes a branch away from the player's computer. Its commits have to be somewhere else, unless `force`. */
  const deleteBranch = (name: string, force = false) => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    const { refs } = state;
    const { good, bad } = answers(state);
    const commit = commitOf(state, "local", name);
    if (!refs || commit === undefined || name === MASTER || name === refs.current) {
      return bad("failed", name === refs?.current ? `You are on ${name}. Change to another branch first.` : `There is no branch ${name} that can go.`);
    }
    const known = [commitOf(state, "tracked", name), headOf(state), state.branches.origin, state.branches.server].filter((other) => other !== undefined);
    const { contains } = await git();
    if (!force && !(await Promise.all(known.map((other) => contains(other, commit)))).includes(true)) {
      return bad("not merged", `${name} has commits that are nowhere else. They would be lost.`);
    }
    const next = withBranch(own.getState(), "local", name, null);
    update({
      branches: next.branches,
      refs: { ...next.refs!, previous: refs.previous === name ? null : refs.previous, upstream: refs.upstream.filter((other) => other !== name) },
    });
    return good("deleted", `${name} is gone from your computer.`);
  });

  /** PC-11: takes a branch away from the server. */
  const deleteOnServer = (name: string) => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    const { good, bad } = answers(state);
    if (name === MASTER || commitOf(state, "server", name) === undefined) {
      return bad(name === MASTER ? "protected" : "failed", name === MASTER ? `${MASTER} is protected.` : `The server has no branch ${name}.`);
    }
    update(withBranch(withBranch(own.getState(), "server", name, null), "tracked", name, null));
    onDeleted(name);
    return good("deleted", `${name} is gone from the server.`);
  });

  /** Changes what the next commit from the terminal will hold. */
  function stage(staged: SourceFiles): void {
    const { committed, merge } = own.getState();
    update({ staged: merge || changedFiles({ files: staged, committed }).length > 0 ? staged : null });
  }

  return {
    git,
    commit,
    push,
    pull,
    stage,
    commitsSince,
    updateFromMaster,
    merge,
    remember,
    startBranch,
    createBranch,
    deleteBranch,
    deleteOnServer,

    /** PC-11: `git checkout`, also to a branch that begins at `start`. */
    switchTo: (name: string, start?: CommitId) => oneAtATime(async (): Promise<GitAnswer> =>
      (start === undefined ? null : badName(own.getState(), name)) ?? await goTo(name, start)),

    /** PC-11: `git fetch`. */
    fetch: (prune = false) => oneAtATime(async (): Promise<GitAnswer> => {
      const state = own.getState();
      update(fetched(state, prune));
      return answers(state).good("nothing new", "Your computer knows what is on the server now.");
    }),

    /** PC-11: the player's files as they were before the merge. A merge never starts with changes that are not committed. */
    abortMerge: () => oneAtATime(async (): Promise<GitAnswer> => {
      const state = own.getState();
      if (!state.merge) {
        return answers(state).bad("nothing new", "There is no merge to stop.");
      }
      update({ files: state.committed, staged: null, merge: null });
      return answers(state).good("switched", "The merge is off, and your files are as they were before.");
    }),

    /** PC-11: the files that would have conflicts if the server merged a commit into master now. */
    conflictsWithMaster: (commit: CommitId) => oneAtATime(async (): Promise<readonly string[]> => {
      const { server } = own.getState().branches;
      const { contains, merge: tryMerge } = await git();
      if (await contains(commit, server) || await contains(server, commit)) {
        return [];
      }
      const result = await tryMerge(server, commit, player());
      return result.kind === "conflicts" ? result.conflicts : [];
    }),

    /** PC-11: the server merges a commit into its master. Null when there are conflicts. */
    mergeOnServer: (commit: CommitId, message: string, by: Author = player()) => oneAtATime(async (): Promise<CommitInfo | null> => {
      const { server } = own.getState().branches;
      const { merge: tryMerge, commit: write, log } = await git();
      const result = await tryMerge(server, commit, by);
      if (result.kind === "conflicts") {
        return null;
      }
      const id = await write(result.files, [server, commit], message, by);
      update(withBranch(own.getState(), "server", MASTER, id));
      const [merged] = await log(id, 1);
      return merged!;
    }),

    /** Puts one file back to the last commit. */
    discard(path: string): void {
      const { files, committed, staged } = own.getState();
      const undo = (now: SourceFiles) => ({ ...without(now, [path]), ...path in committed && { [path]: committed[path]! } });
      update({ files: undo(files) });
      if (staged) {
        stage(undo(staged));
      }
    },


    /** A coworker's commit gets on top of what the server has: by a push, or by a pull request when master is protected. */
    pushByCoworker: (id: string, person: PersonId, message: string, changes: SourceFiles) => oneAtATime(async () => {
      const { branches, coworkerPushes, refs, requests = [] } = own.getState();
      if (coworkerPushes.includes(id)) {
        return;
      }
      const { filesAt, commit: write, log } = await git();
      const before = await filesAt(branches.server);
      const files = { ...before, ...fitToLayout(before, changes) };
      const seconds = secondsNow(game.getState());
      let commitId = await write(files, [branches.server], message, coworker(person, refs ? seconds - COWORKER_WAITED : seconds));
      const [theirs] = await log(commitId, 1);
      if (refs) {
        const branch = id.slice(id.lastIndexOf("/") + 1);
        const number = nextNumber(requests);
        const title = message.split("\n")[0]!;
        const head = commitId;
        commitId = await write(files, [branches.server, head], mergeMessageFor({ number, branch, title }), coworker(person, seconds));
        const author = theirs!.author.name;
        const reviewers = reviewersFor(author);
        update({ requests: [...requests, {
          number, repository: REPOSITORY, branch, title, text: "", author, reviewers, openedAt: seconds - COWORKER_WAITED, head,
          status: "merged", merged: { commit: commitId, at: seconds },
          comments: [{ from: reviewers[0]!, at: seconds - COWORKER_WAITED / 2, text: "Approved.", approves: true }],
        }] });
      }
      const [latest] = await log(commitId, 1);
      const now = own.getState();
      update({ branches: { ...now.branches, server: commitId }, coworkerPushes: [...now.coworkerPushes, id] });
      onPushed(latest!);
    }),

    /** Who changed a file with conflicts, and what it was before. Null when no merge is going on. */
    async sidesOf(path: string): Promise<Sides | null> {
      const { merge, refs } = own.getState();
      const head = headOf(own.getState());
      if (!merge) {
        return null;
      }
      const { filesAt, mergeBase } = await git();
      const whoChanged = async (older: CommitId, newer: CommitId) => {
        const commits: CommitInfo[] = [];
        const all = await commitsSince(older, newer);
        for (const info of refs ? withoutMerges(all) : all) {
          const before = info.parents[0] ? await filesAt(info.parents[0]) : {};
          if ((await filesAt(info.commit))[path] !== before[path]) {
            commits.push(info);
          }
        }
        return commits;
      };
      const base = await mergeBase(head, merge.theirs);
      return {
        base: base ? (await filesAt(base))[path] ?? "" : "",
        ours: await whoChanged(merge.theirs, head),
        theirs: await whoChanged(head, merge.theirs),
      };
    },

    /** Puts Git's marks back into a file with conflicts, as they were right after the pull. */
    startOver: (path: string) => oneAtATime(async () => {
      const { merge } = own.getState();
      if (merge) {
        const labels = { ours: currentBranch(own.getState()), theirs: merge.from ?? `origin/${MASTER}` };
        const { files } = await (await git()).merge(headOf(own.getState()), merge.theirs, player(), labels);
        const { [path]: _forgotten, ...decisions } = merge.decisions;
        const { staged } = own.getState();
        update({ files: { ...own.getState().files, [path]: files[path]! }, staged: staged && without(staged, [path]), merge: { ...merge, decisions } });
      }
    }),

    /** The history that the player's computer knows, newest first. */
    async history(): Promise<CommitInfo[]> {
      await whenReady();
      return (await git()).log(headOf(own.getState()));
    },

    /** How many commits the server does not have yet, as far as the player's computer knows. */
    async toPush(): Promise<number> {
      await whenReady();
      const state = own.getState();
      return (await commitsSince(commitOf(state, "tracked", currentBranch(state)) ?? state.branches.origin, headOf(state))).length;
    },

    service: {
      async workingFiles() {
        await whenReady();
        return own.getState().files;
      },
      async filesAt(commitId) {
        await whenReady();
        return (await git()).filesAt(commitId);
      },
    } satisfies Repository,
  };
}

export type BankRepository = ReturnType<typeof createRepository>;
