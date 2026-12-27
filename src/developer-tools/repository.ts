// The bank's Git repository: the player's copy, and the server's copy that coworkers and Build Mule share.
// Both use the same store of objects. Only the branches in the state say who has which commit.

import type { CommitId, Repository, SourceFiles } from "../shared/computer.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { PersonId } from "../shared/people.ts";
import { hasMarks } from "./git/conflicts.ts";
import type { Author, CommitInfo, GitObjects } from "./git/objects.ts";
import { fileName } from "./paths.ts";
import { changedFiles, type DeveloperState, without } from "./state.ts";
import { authorOf, coworker, secondsNow } from "./story-date.ts";

/** What a command did, for a tool that has its own words for it. */
export type GitOutcome =
  | "committed" | "pushed" | "fast-forward" | "merged" | "conflicts" | "nothing new"
  | "no message" | "merge not finished" | "changes in the way" | "behind" | "failed";

export interface GitAnswer {
  /** What happened, in plain words. */
  readonly text: string;
  readonly good: boolean;
  /** The button that goes on from here. "decide": the conflicts, and the answer is out of date once they are decided. */
  readonly next: "commit" | "pull" | "push" | "decide" | null;
  readonly outcome: GitOutcome;
  /** The branches when the command started. */
  readonly before: DeveloperState["branches"];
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

const answers = (before: GitAnswer["before"]) => ({
  good: (outcome: GitOutcome, text: string, next: GitAnswer["next"] = null): GitAnswer => ({ text, good: true, next, outcome, before }),
  bad: (outcome: GitOutcome, text: string, next: GitAnswer["next"] = null): GitAnswer => ({ text, good: false, next, outcome, before }),
});
const count = (number: number, noun: string) => `${number} ${noun}${number === 1 ? "" : "s"}`;

function names(commits: readonly CommitInfo[]): string {
  return [...new Set(commits.map(({ author }) => author.name))].join(" and ");
}

interface Options {
  readonly game: Game;
  readonly own: OwnData<DeveloperState>;
  whenReady(): Promise<void>;
  /** Runs after the server got a new commit. */
  onPushed(commit: CommitInfo): void;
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

export function createRepository({ game, own, whenReady, onPushed }: Options) {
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
    const { committed, merge, branches } = own.getState();
    const files = staged ?? own.getState().files;
    const { good, bad } = answers(branches);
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
    const parents = merge ? [branches.master, merge.theirs] : [branches.master];
    const id = await (await git()).commit(files, parents, message, player());
    // The player may have typed while Git was writing. Those changes stay, and belong to the next commit.
    update({ committed: files, staged: null, merge: null, branches: { ...own.getState().branches, master: id } });
    game.send({ type: "code/committed", commit: id });
    return good("committed", `Committed ${id.slice(0, 7)} on your computer. Push it to share it.`, "push");
  });

  const push = () => oneAtATime(async (): Promise<GitAnswer> => {
    const { branches, merge } = own.getState();
    const { log, contains } = await git();
    const { good, bad } = answers(branches);
    if (merge) {
      return bad("merge not finished", "You are in the middle of a merge. Commit it first, then push.", "commit");
    }
    if (branches.master === branches.server) {
      return bad("nothing new", changedFiles(own.getState()).length > 0
        ? "There is nothing to push. Your changes are not committed yet, and Git only pushes commits."
        : "There is nothing to push. The server already has all your commits.", changedFiles(own.getState()).length > 0 ? "commit" : null);
    }
    if (!await contains(branches.master, branches.server)) {
      const missing = await commitsSince(branches.master, branches.server);
      return bad("behind", `The server refused your push, because it has ${count(missing.length, "commit")} by ${names(missing)} that you do not have yet. Nothing is lost. Pull first, then push again.`, "pull");
    }
    const sent = await commitsSince(branches.server, branches.master);
    const [latest] = await log(branches.master, 1);
    update({ branches: { master: branches.master, origin: branches.master, server: branches.master } });
    onPushed(latest!);
    game.send({ type: "code/pushed", commit: branches.master });
    return good("pushed", `Pushed ${count(sent.length, "commit")}. Build Mule takes over from here.`);
  });

  const pull = (mergeMessage = MERGE_MESSAGE) => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    const { branches: { master, server } } = state;
    const { contains, filesAt, merge, commit: write } = await git();
    const { good, bad } = answers(state.branches);
    if (state.merge) {
      return bad("merge not finished", "You are in the middle of a merge. Commit it first, then pull.", "commit");
    }
    if (await contains(master, server)) {
      update({ branches: { master, origin: server, server } });
      return good("nothing new", "You already have everything that is on the server.");
    }
    if (changedFiles(state).length > 0 || state.staged) {
      update({ branches: { master, origin: server, server } }); // A pull always asks the server first.
      return bad("changes in the way", "The server has something new, but you have changes that are not committed. Commit them first, so that the pull cannot overwrite them.", "commit");
    }
    const news = await commitsSince(master, server);
    const arrived = `Pulled ${count(news.length, "commit")} by ${names(news)}`;
    if (await contains(server, master)) {
      const files = await filesAt(server);
      update({ files, committed: files, branches: { master: server, origin: server, server } });
      game.send({ type: "code/pulled", conflicts: false });
      return good("fast-forward", `${arrived}.`);
    }
    const result = await merge(master, server, player());
    if (result.kind === "merged") {
      const id = await write(result.files, [master, server], mergeMessage, player());
      update({ files: result.files, committed: result.files, branches: { master: id, origin: server, server } });
      game.send({ type: "code/pulled", conflicts: false });
      return good("merged", `${arrived}, and merged them with yours. Push to share the result.`, "push");
    }
    update({
      files: result.files,
      staged: without(result.files, result.conflicts),
      merge: { theirs: server, conflicts: result.conflicts, decisions: {} },
      branches: { master, origin: server, server },
    });
    game.send({ type: "code/pulled", conflicts: true });
    return bad("conflicts", `${arrived}, but you both changed the same lines in ${result.conflicts.map(fileName).join(", ")}. Nothing is broken. Git only needs somebody to decide what stays.`, "decide");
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

    /** Puts one file back to the last commit. */
    discard(path: string): void {
      const { files, committed, staged } = own.getState();
      const undo = (now: SourceFiles) => ({ ...without(now, [path]), ...path in committed && { [path]: committed[path]! } });
      update({ files: undo(files) });
      if (staged) {
        stage(undo(staged));
      }
    },


    /** A coworker pushes a commit on top of what the server has. */
    pushByCoworker: (id: string, person: PersonId, message: string, changes: SourceFiles) => oneAtATime(async () => {
      const { branches, coworkerPushes } = own.getState();
      if (coworkerPushes.includes(id)) {
        return;
      }
      const { filesAt, commit: write, log } = await git();
      const before = await filesAt(branches.server);
      const files = { ...before, ...fitToLayout(before, changes) };
      const commitId = await write(files, [branches.server], message, coworker(person, secondsNow(game.getState())));
      const [latest] = await log(commitId, 1);
      const now = own.getState();
      update({ branches: { ...now.branches, server: commitId }, coworkerPushes: [...now.coworkerPushes, id] });
      onPushed(latest!);
    }),

    /** Who changed a file with conflicts, and what it was before. Null when no merge is going on. */
    async sidesOf(path: string): Promise<Sides | null> {
      const { merge, branches: { master } } = own.getState();
      if (!merge) {
        return null;
      }
      const { filesAt, mergeBase } = await git();
      const whoChanged = async (older: CommitId, newer: CommitId) => {
        const commits: CommitInfo[] = [];
        for (const info of await commitsSince(older, newer)) {
          const before = info.parents[0] ? await filesAt(info.parents[0]) : {};
          if ((await filesAt(info.commit))[path] !== before[path]) {
            commits.push(info);
          }
        }
        return commits;
      };
      const base = await mergeBase(master, merge.theirs);
      return {
        base: base ? (await filesAt(base))[path] ?? "" : "",
        ours: await whoChanged(merge.theirs, master),
        theirs: await whoChanged(master, merge.theirs),
      };
    },

    /** Puts Git's marks back into a file with conflicts, as they were right after the pull. */
    startOver: (path: string) => oneAtATime(async () => {
      const { merge, branches } = own.getState();
      if (merge) {
        const { files } = await (await git()).merge(branches.master, merge.theirs, player());
        const { [path]: _forgotten, ...decisions } = merge.decisions;
        const { staged } = own.getState();
        update({ files: { ...own.getState().files, [path]: files[path]! }, staged: staged && without(staged, [path]), merge: { ...merge, decisions } });
      }
    }),

    /** The history that the player's computer knows, newest first. */
    async history(): Promise<CommitInfo[]> {
      await whenReady();
      return (await git()).log(own.getState().branches.master);
    },

    /** How many commits the server does not have yet, as far as the player's computer knows. */
    async toPush(): Promise<number> {
      await whenReady();
      const { origin, master } = own.getState().branches;
      return (await commitsSince(origin, master)).length;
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
