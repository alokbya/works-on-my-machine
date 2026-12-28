// The branches of a day with a protected master (PC-11). These functions only read the state, or say what changes in it.
//
//   the player's computer              the server
//   branches.master, refs.local   ──►  branches.server, refs.server
//   branches.origin, refs.tracked ◄──  (what the player's computer last heard about the server)
//
// Days from before branches have no `refs`. They have only master, and everybody pushes to it.

import type { CommitId, SourceFiles } from "../shared/computer.ts";
import { changedFiles, type DeveloperState, without } from "./state.ts";

export const MASTER = "master";

type Commits = Readonly<Record<string, CommitId>>;

/** Every branch except master, which stays in `branches`. */
export interface BranchRefs {
  /** The branch that the player works on. */
  readonly current: string;
  /** The one before it, for `git checkout -`. */
  readonly previous: string | null;
  readonly local: Commits;
  readonly tracked: Commits;
  readonly server: Commits;
  /** The player's branches that `git pull` and `git push` know a branch on the server for. */
  readonly upstream: readonly string[];
}

export const newBranchRefs = (): BranchRefs => ({ current: MASTER, previous: null, local: {}, tracked: {}, server: {}, upstream: [] });

/** The part of the state that says who has which commit. */
export type Refs = Pick<DeveloperState, "branches" | "refs">;

/** "tracked": the server's branches as the player's computer knows them, such as origin/master. */
export type Where = "local" | "tracked" | "server";

const MASTER_IN = { local: "master", tracked: "origin", server: "server" } as const;

/** All branches in one place, master first and the others in alphabetical order. */
export function branchesIn({ branches, refs }: Refs, where: Where): [name: string, commit: CommitId][] {
  return [[MASTER, branches[MASTER_IN[where]]], ...Object.entries(refs?.[where] ?? {}).sort(([one], [other]) => one < other ? -1 : 1)];
}

export const commitOf = (state: Refs, where: Where, name: string): CommitId | undefined =>
  branchesIn(state, where).find(([other]) => other === name)?.[1];

export const currentBranch = ({ refs }: Pick<Refs, "refs">): string => refs?.current ?? MASTER;

/** The last commit of the branch that the player works on. */
export const headOf = (state: Refs): CommitId => commitOf(state, "local", currentBranch(state))!;

/** The branch on the server that belongs to one of the player's branches. Null: `git push` has to be told. */
export const upstreamOf = ({ refs }: Pick<Refs, "refs">, name: string): string | null =>
  name === MASTER || refs?.upstream.includes(name) ? name : null;

/** The same branches, with one of them moved, added, or with null removed. */
export function withBranch({ branches, refs }: Refs, where: Where, name: string, commit: CommitId | null): Refs {
  if (name === MASTER || !refs) {
    return { branches: { ...branches, [MASTER_IN[where]]: commit ?? "" }, ...refs && { refs } };
  }
  const others = Object.entries(refs[where]).filter(([other]) => other !== name);
  return { branches, refs: { ...refs, [where]: Object.fromEntries(commit === null ? others : [...others, [name, commit]]) } };
}

/** What the player's computer knows after it asked the server. `prune`: it also forgets what the server no longer has. */
export function fetched({ branches, refs }: Refs, prune = false): Refs {
  return {
    branches: { ...branches, origin: branches.server },
    ...refs && { refs: { ...refs, tracked: { ...!prune && refs.tracked, ...refs.server } } },
  };
}

/** The rules of `git check-ref-format` that a person can break by accident. */
export const isBranchName = (name: string): boolean =>
  name !== "" && name !== "@" && name !== "HEAD" && !/[\u0000-\u0020\u007f~^:?*[\\]|\.\.|@\{|\/\/|^[-/]|[/.]$|(?:^|\/)\.|\.lock(?:\/|$)/.test(name);

export interface InTheWay {
  readonly changed: readonly string[];
  /** Files that Git does not know yet. */
  readonly untracked: readonly string[];
}

/**
 * What the player has not committed comes along to another commit, as with `git checkout`. That is not possible for a
 * file that is different there, because one of the two versions would be lost.
 */
export function carryOver(state: Pick<DeveloperState, "files" | "committed" | "staged">, target: SourceFiles): { readonly files: SourceFiles; readonly staged: SourceFiles | null } | InTheWay {
  const { files, committed } = state;
  const staged = state.staged ?? committed;
  const mine = [...new Set([...changedFiles({ files, committed }), ...changedFiles({ files: staged, committed })].map(({ path }) => path))].sort();
  const isSame = (path: string) => target[path] === committed[path];
  const blocked = mine.filter((path) => !isSame(path) && !(files[path] === target[path] && [target[path], committed[path]].includes(staged[path])));
  if (blocked.length > 0) {
    const isNew = (path: string) => committed[path] === undefined && staged[path] === undefined;
    return { changed: blocked.filter((path) => !isNew(path)), untracked: blocked.filter(isNew) };
  }
  const kept = mine.filter(isSame);
  const withMine = (own: SourceFiles) => ({ ...without(target, kept), ...Object.fromEntries(kept.flatMap((path) => path in own ? [[path, own[path]!]] : [])) });
  const nextStaged = withMine(staged);
  return { files: withMine(files), staged: changedFiles({ files: nextStaged, committed: target }).length > 0 ? nextStaged : null };
}
