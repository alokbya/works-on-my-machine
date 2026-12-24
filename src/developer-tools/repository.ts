// The bank's Git repository: the player's copy, and the server's copy that coworkers and Build Mule share.
// Both use the same store of objects. Only the branches in the state say who has which commit.

import type { CommitId, Repository, SourceFiles } from "../shared/computer.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { PersonId } from "../shared/people.ts";
import type { Author, CommitInfo, GitObjects } from "./git/objects.ts";
import { changedFiles, type DeveloperState } from "./state.ts";
import { authorOf, coworker, secondsNow } from "./story-date.ts";

export interface GitAnswer {
  /** What happened, in plain words. */
  readonly text: string;
  readonly good: boolean;
}

const CONFLICT_MARKER = /^(<{7} |={7}$|>{7} )/m;
const good = (text: string): GitAnswer => ({ text, good: true });
const bad = (text: string): GitAnswer => ({ text, good: false });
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

export function createRepository({ game, own, whenReady, onPushed }: Options) {
  let objects: Promise<GitObjects> | undefined;
  /** isomorphic-git is large, so it loads after the first screen. */
  const git = () => objects ??= import("./git/objects.ts").then(({ createGitObjects }) => createGitObjects(own.files));
  const update = (change: Partial<DeveloperState>) => own.setState({ ...own.getState(), ...change });
  const player = (): Author => authorOf(game.getState().player, secondsNow(game.getState()));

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

  const commit = (message: string) => oneAtATime(async (): Promise<GitAnswer> => {
    const { files, merge, branches } = own.getState();
    if (!message.trim()) {
      return bad("Write a commit message first. Say what you changed, and why.");
    }
    if (!merge && changedFiles(own.getState()).length === 0) {
      return bad("There is nothing to commit. No file has changed since the last commit.");
    }
    const unfinished = merge?.conflicts.filter((path) => CONFLICT_MARKER.test(files[path] ?? "")) ?? [];
    if (unfinished.length > 0) {
      return bad(`${unfinished.join(", ")} still has conflict markers (<<<<<<<, ======= and >>>>>>>). Edit the file until it is right and the markers are gone, then commit.`);
    }
    const parents = merge ? [branches.master, merge.theirs] : [branches.master];
    const id = await (await git()).commit(files, parents, message, player());
    // The player may have typed while Git was writing. Those changes stay, and belong to the next commit.
    update({ committed: files, merge: null, branches: { ...own.getState().branches, master: id } });
    game.send({ type: "code/committed", commit: id });
    return good(`Committed ${id.slice(0, 7)} on your computer. Push it to share it.`);
  });

  const push = () => oneAtATime(async (): Promise<GitAnswer> => {
    const { branches, merge } = own.getState();
    const { log, contains } = await git();
    if (merge) {
      return bad("You are in the middle of a merge. Commit it first, then push.");
    }
    if (branches.master === branches.server) {
      return bad(changedFiles(own.getState()).length > 0
        ? "There is nothing to push. Your changes are not committed yet, and Git only pushes commits."
        : "There is nothing to push. The server already has all your commits.");
    }
    if (!await contains(branches.master, branches.server)) {
      const missing = await commitsSince(branches.master, branches.server);
      return bad(`The server refused your push, because it has ${count(missing.length, "commit")} by ${names(missing)} that you do not have yet. Nothing is lost. Pull first, then push again.`);
    }
    const sent = await commitsSince(branches.server, branches.master);
    const [latest] = await log(branches.master, 1);
    update({ branches: { master: branches.master, origin: branches.master, server: branches.master } });
    onPushed(latest!);
    game.send({ type: "code/pushed", commit: branches.master });
    return good(`Pushed ${count(sent.length, "commit")}. Build Mule takes over from here.`);
  });

  const pull = () => oneAtATime(async (): Promise<GitAnswer> => {
    const state = own.getState();
    const { branches: { master, server } } = state;
    const { contains, filesAt, merge, commit: write } = await git();
    if (state.merge) {
      return bad("You are in the middle of a merge. Commit it first, then pull.");
    }
    if (await contains(master, server)) {
      update({ branches: { master, origin: server, server } });
      return good("You already have everything that is on the server.");
    }
    if (changedFiles(state).length > 0) {
      return bad("The server has something new, but you have changes that are not committed. Commit them first, so that the pull cannot overwrite them.");
    }
    const news = await commitsSince(master, server);
    const arrived = `Pulled ${count(news.length, "commit")} by ${names(news)}`;
    if (await contains(server, master)) {
      const files = await filesAt(server);
      update({ files, committed: files, branches: { master: server, origin: server, server } });
      game.send({ type: "code/pulled", conflicts: false });
      return good(`${arrived}.`);
    }
    const result = await merge(master, server, player());
    if (result.kind === "merged") {
      const id = await write(result.files, [master, server], "Merge branch 'master' of the server", player());
      update({ files: result.files, committed: result.files, branches: { master: id, origin: server, server } });
      game.send({ type: "code/pulled", conflicts: false });
      return good(`${arrived}, and merged them with yours. Push to share the result.`);
    }
    update({
      files: result.files,
      merge: { theirs: server, conflicts: result.conflicts },
      branches: { master, origin: server, server },
    });
    game.send({ type: "code/pulled", conflicts: true });
    return bad(`${arrived}, but you both changed the same lines in ${result.conflicts.join(", ")}. Open the file, decide what stays, remove the markers, then commit.`);
  });

  return {
    git,
    commit,
    push,
    pull,

    /** Puts one file back to the last commit. */
    discard(path: string): void {
      const { files, committed } = own.getState();
      const { [path]: _changed, ...others } = files;
      update({ files: path in committed ? { ...others, [path]: committed[path]! } : others });
    },

    /** A coworker pushes a commit on top of what the server has. */
    pushByCoworker: (id: string, person: PersonId, message: string, changes: SourceFiles) => oneAtATime(async () => {
      const { branches, coworkerPushes } = own.getState();
      if (coworkerPushes.includes(id)) {
        return;
      }
      const { filesAt, commit: write, log } = await git();
      const files = { ...await filesAt(branches.server), ...changes };
      const commitId = await write(files, [branches.server], message, coworker(person, secondsNow(game.getState())));
      const [latest] = await log(commitId, 1);
      const now = own.getState();
      update({ branches: { ...now.branches, server: commitId }, coworkerPushes: [...now.coworkerPushes, id] });
      onPushed(latest!);
    }),

    /** The three versions of a file during a merge with conflicts. A screen for conflicts needs them. */
    async versionsOf(path: string): Promise<{ base?: string; ours?: string; theirs?: string } | null> {
      const { merge, branches } = own.getState();
      if (!merge) {
        return null;
      }
      const { filesAt, mergeBase } = await git();
      const [base, ours, theirs] = await Promise.all([mergeBase(branches.master, merge.theirs), branches.master, merge.theirs].map(
        async (id) => { const known = await id; return known ? (await filesAt(known))[path] : undefined; },
      ));
      return { ...(base !== undefined && { base }), ...(ours !== undefined && { ours }), ...(theirs !== undefined && { theirs }) };
    },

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
