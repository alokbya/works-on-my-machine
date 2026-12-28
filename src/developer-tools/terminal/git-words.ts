// SPIKE. What Git says, word for word. git-says.txt holds the same words from a real Git, and the test compares them.

import { branchesIn, commitOf, MASTER, type Refs } from "../branches.ts";
import type { CommitInfo } from "../git/objects.ts";
import { countLines } from "../git/conflicts.ts";
import { foldersAbove } from "../paths.ts";
import type { SourceFiles } from "../../shared/computer.ts";

/** The bank's server. The address is only text: nothing in the game opens it. */
export const REMOTE = "git.thirdprairie.example:customer-lookup.git";

const URL = REMOTE.replace(/\.git$/, "");

/** The message that Git gives to a merge. */
export const MERGE_MESSAGE = `Merge branch 'master' of ${URL}`;

/** What a pull brought in, or what the player named after `git merge`. Git leaves out where it goes only for master. */
export const mergeMessageFor = (what: string, into: string) => `Merge ${what}${into === MASTER ? "" : ` into ${into}`}`;
export const pulledFrom = (name: string) => `branch '${name}' of ${URL}`;

const paint = (color: 1 | 31 | 32 | 33 | 36) => (text: string) => `\u001b[${color}m${text}\u001b[0m`;
export const [bold, red, green, yellow, cyan] = [paint(1), paint(31), paint(32), paint(33), paint(36)];

const short = (commit: string) => commit.slice(0, 7);
const lines = (...all: readonly string[]) => all.map((line) => `${line}\n`).join("");
const plural = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;

/** How far the player's branch and the server's are apart, as far as the player's computer knows. */
export interface Distance {
  readonly ahead: number;
  readonly behind: number;
  /** The server's branch, such as "origin/master". Null when Git knows of none for this branch. */
  readonly upstream: string | null;
  /** The branch is no longer on the server. */
  readonly gone?: boolean;
}

export function branchWords({ ahead, behind, upstream, gone = false }: Distance): string {
  if (!upstream) {
    return "";
  }
  if (gone) {
    return lines(`Your branch is based on '${upstream}', but the upstream is gone.`, '  (use "git branch --unset-upstream" to fixup)');
  }
  if (ahead > 0 && behind > 0) {
    return lines(`Your branch and '${upstream}' have diverged,`,
      `and have ${ahead} and ${behind} different commit${behind === 1 ? "" : "s"} each, respectively.`,
      '  (use "git pull" to merge the remote branch into yours)');
  }
  return ahead > 0 ? lines(`Your branch is ahead of '${upstream}' by ${plural(ahead, "commit", "commits")}.`, '  (use "git push" to publish your local commits)')
    : behind > 0 ? lines(`Your branch is behind '${upstream}' by ${plural(behind, "commit", "commits")}, and can be fast-forwarded.`, '  (use "git pull" to update your local branch)')
      : lines(`Your branch is up-to-date with '${upstream}'.`);
}

/** The same in the list of `git branch -v`. `named`: with the server's branch, as in "-vv". */
export function shortDistance({ ahead, behind, upstream, gone = false }: Distance, named: boolean): string {
  const apart = gone ? "gone" : [ahead > 0 && `ahead ${ahead}`, behind > 0 && `behind ${behind}`].filter(Boolean).join(", ");
  const text = named && upstream ? `${upstream}${apart && `: ${apart}`}` : upstream ? apart : "";
  return text && `[${text}] `;
}

type Changes = readonly { readonly path: string; readonly change: "changed" | "new" | "deleted" }[];

export interface Situation extends Distance {
  /** The branch that the player is on. */
  readonly branch: string;
  readonly merging: boolean;
  readonly unmerged: readonly { readonly path: string; readonly added: boolean }[];
  /** What the next commit changes. */
  readonly staged: Changes;
  /** What changed since then. */
  readonly unstaged: Changes;
  /** Files that Git does not know yet. */
  readonly untracked: readonly string[];
  /** All files that it knows. */
  readonly tracked: readonly string[];
}

const LABELS = { changed: "modified:   ", new: "new file:   ", deleted: "deleted:    " };

/** The way to a file from a folder of the repository, such as "../A.cs". */
function pathFrom(folder: string, path: string): string {
  const here = folder.split("/").filter(Boolean);
  const there = path.split("/");
  while (here.length > 0 && here[0] === there[0]) {
    here.shift();
    there.shift();
  }
  return "../".repeat(here.length) + there.join("/") || "./";
}

/** Git names a folder instead of its files, such as "docs/", as long as it knows nothing in there. */
function inNewFolders(untracked: readonly string[], tracked: readonly string[]): string[] {
  return [...new Set(untracked.map((path) =>
    foldersAbove(path).map((folder) => `${folder}/`).find((folder) => !tracked.some((file) => file.startsWith(folder))) ?? path))];
}

/** `folder`: where the player is. A commit that has nothing to do says the same, without hints. */
export function statusWords({ branch, merging, unmerged, staged, unstaged, untracked, tracked, ...distance }: Situation, folder: string, hints = true): string {
  const parts: string[] = [];
  const hint = (text: string) => hints ? `  (use ${text})\n` : "";
  const list = (title: string, uses: string, files: readonly string[]) =>
    files.length > 0 && parts.push(`${title}\n${uses}${hints ? "\n" : ""}${lines(...files.map((file) => `\t${file}`))}\n`);
  const named = (changes: Changes, color: typeof red) => changes.map(({ path, change }) => color(LABELS[change] + pathFrom(folder, path)));

  list("Changes to be committed:", merging ? "" : hint('"git reset HEAD <file>..." to unstage'), named(staged, green));
  list("Unmerged paths:", hint('"git add <file>..." to mark resolution'), unmerged.map(({ path, added }) => red(`${added ? "both added:      " : "both modified:   "}${pathFrom(folder, path)}`)));
  list("Changes not staged for commit:", hint(`"git add${unstaged.some(({ change }) => change === "deleted") ? "/rm" : ""} <file>..." to update what will be committed`)
    + hint('"git checkout -- <file>..." to discard changes in working directory'), named(unstaged, red));
  list("Untracked files:", hint('"git add <file>..." to include in what will be committed'), inNewFolders(untracked, tracked).map((path) => red(pathFrom(folder, path))));

  const merge = !merging ? "" : `${unmerged.length > 0
    ? lines("You have unmerged paths.", '  (fix conflicts and run "git commit")')
    : lines("All conflicts fixed but you are still merging.", '  (use "git commit" to conclude merge)')}\n`;
  const end = staged.length > 0 ? ""
    : unmerged.length > 0 || unstaged.length > 0 ? `no changes added to commit${hints ? ' (use "git add" and/or "git commit -a")' : ""}\n`
      : untracked.length > 0 ? `nothing added to commit but untracked files present${hints ? ' (use "git add" to track)' : ""}\n`
        : "nothing to commit, working directory clean\n";
  return `On branch ${branch}\n${branchWords(distance)}${merge}${parts.join("")}${end}`;
}

/** The files that are still changed after `git reset`. */
export const resetWords = (unstaged: Changes, unmerged: readonly { readonly path: string }[]) => {
  const files = [...unstaged.map(({ path, change }) => ({ path, letter: change === "deleted" ? "D" : "M" })), ...unmerged.map(({ path }) => ({ path, letter: "U" }))];
  return files.length === 0 ? "" : lines("Unstaged changes after reset:", ...files.sort((a, b) => a.path < b.path ? -1 : 1).map(({ path, letter }) => `${letter}\t${path}`));
};

/** " 2 files changed, 2 insertions(+)", and the files that are new or gone. */
export function summaryWords(before: SourceFiles, after: SourceFiles, graph = false): string {
  const files = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((path) => before[path] !== after[path]).sort()
    .map((path) => ({ path, ...countLines(before[path] ?? "", after[path] ?? "") }));
  const added = files.reduce((sum, file) => sum + file.added, 0);
  const deleted = files.reduce((sum, file) => sum + file.deleted, 0);
  return (graph ? graphOf(files) : "") + lines(
    ` ${plural(files.length, "file", "files")} changed`
      + (added > 0 || deleted === 0 ? `, ${plural(added, "insertion", "insertions")}(+)` : "")
      + (deleted > 0 || added === 0 ? `, ${plural(deleted, "deletion", "deletions")}(-)` : ""),
    ...files.flatMap(({ path }) => !(path in before) ? [` create mode 100644 ${path}`] : !(path in after) ? [` delete mode 100644 ${path}`] : []),
  );
}

/** " CustomerPage.cs | 2 +-", at most 80 characters wide. The signs shrink when a file has more changes than fit. */
function graphOf(files: readonly { path: string; added: number; deleted: number }[]): string {
  const most = Math.max(...files.map(({ added, deleted }) => added + deleted));
  const names = Math.max(...files.map(({ path }) => path.length));
  const digits = String(most).length;
  const room = Math.min(most, Math.max(6, 80 - names - digits - 6));
  const scale = (count: number) => count === 0 || most <= room ? count : 1 + Math.floor(count * (room - 1) / most);
  return lines(...files.map(({ path, added, deleted }) => {
    const total = Math.max(scale(added + deleted), added > 0 && deleted > 0 ? 2 : 0);
    const plus = added < deleted ? scale(added) : total - scale(deleted);
    const signs = (plus > 0 ? green("+".repeat(plus)) : "") + (total > plus ? red("-".repeat(total - plus)) : "");
    return ` ${path.padEnd(names)} | ${String(added + deleted).padStart(digits)}${signs && ` ${signs}`}`;
  }));
}

export const committedWords = (branch: string, commit: string, message: string, summary: string) =>
  lines(`[${branch} ${short(commit)}] ${message.trim().split("\n")[0]}`) + summary;

/** The server speaks in the lines that start with "remote:". */
export const pushedWords = (from: string, to: string) =>
  lines("remote: Build Mule takes over from here.", `To ${REMOTE}`, `   ${short(from)}..${short(to)}  master -> master`);

/** What the bank's server says during a push. */
export const remote = (...said: readonly string[]) => lines(...said.map((line) => `remote: ${line}`));

/** A push to a branch other than master (PC-11). `from`: what the player called it, such as "HEAD". */
export const pushedBranchWords = (from: string, to: string, old: string | undefined, now: string, forced: boolean) => lines(`To ${REMOTE}`,
  old === undefined ? ` * [new branch]      ${from} -> ${to}`
    : forced ? ` + ${short(old)}...${short(now)} ${from} -> ${to} (forced update)`
      : `   ${short(old)}..${short(now)}  ${from} -> ${to}`);

/** PC-11: nobody pushes to master. `branch`: the player is on a branch already, and only named the wrong target. */
export function protectedWords(from: string, branch: string | null, ticket: string | null): string {
  const name = branch ?? ticket ?? "my-branch";
  return remote("", "master is protected. Only a pull request can change it.",
    branch ? "Push your branch instead:" : "Put your commits on a branch, and push the branch:", "",
    ...branch ? [] : [`    git checkout -b ${name}`], `    git push -u origin ${name}`, "")
    + lines(`To ${REMOTE}`, ` ! [remote rejected] ${from} -> master (pre-receive hook declined)`, `error: failed to push some refs to '${REMOTE}'`);
}

export const noRemoteWords = (name: string) =>
  lines(`fatal: '${name}' does not appear to be a git repository`, "fatal: Could not read from remote repository.", "", "Please make sure you have the correct access rights", "and the repository exists.");

/** `git pull` on a branch that Git knows no branch on the server for. */
export const noUpstreamWords = (branch: string) => lines(
  "There is no tracking information for the current branch.", "Please specify which branch you want to merge with.", "See git-pull(1) for details.", "",
  "    git pull <remote> <branch>", "", "If you wish to set tracking information for this branch you can do so with:", "",
  `    git branch --set-upstream-to=origin/<branch> ${branch}`, "");

/** `known`: whether the player's computer has already seen the commits that are missing. */
export function rejectedWords(known: boolean, force: boolean, branch = "master"): string {
  const failed = `error: failed to push some refs to '${REMOTE}'`;
  if (force) {
    return lines("remote: error: denying non-fast-forward refs/heads/master (you should pull first)", `To ${REMOTE}`,
      " ! [remote rejected] master -> master (non-fast-forward)", failed);
  }
  return lines(`To ${REMOTE}`, ` ! [rejected]        ${branch} -> ${branch} (${known ? "non-fast-forward" : "fetch first"})`, failed, ...known ? [
    "hint: Updates were rejected because the tip of your current branch is behind",
    "hint: its remote counterpart. Integrate the remote changes (e.g.",
    "hint: 'git pull ...') before pushing again.",
  ] : [
    "hint: Updates were rejected because the remote contains work that you do",
    "hint: not have locally. This is usually caused by another repository pushing",
    "hint: to the same ref. You may want to first integrate the remote changes",
    "hint: (e.g., 'git pull ...') before pushing again.",
  ], "hint: See the 'Note about fast-forwards' in 'git push --help' for details.");
}

/** What the player's computer heard from the server. `asked`: the one branch that the player named, which Git calls FETCH_HEAD. */
export function fetchedWords(before: Refs, after: Refs, asked?: string): string {
  const tracked = branchesIn(after, "tracked").filter(([name]) => asked === undefined || asked === name).sort(([one], [other]) => one < other ? -1 : 1);
  const news = [
    ...branchesIn(before, "tracked").filter(([name]) => !commitOf(after, "tracked", name)).map(([name]) => ` x [deleted]         (none)     -> origin/${name}`),
    ...asked === undefined ? [] : [` * branch            ${asked.padEnd(10)} -> FETCH_HEAD`],
    ...tracked.flatMap(([name, commit]) => {
      const old = commitOf(before, "tracked", name);
      return old === commit ? [] : [old ? `   ${short(old)}..${short(commit)}  ${name.padEnd(10)} -> origin/${name}` : ` * [new branch]      ${name.padEnd(10)} -> origin/${name}`];
    }),
  ];
  return news.length > 0 ? lines(`From ${URL}`, ...news) : "";
}

export const updatingWords = (from: string, to: string) => lines(`Updating ${short(from)}..${short(to)}`);

/** The files that both sides changed since `base`. Git starts with the last one. */
export function mergingWords(base: SourceFiles, ours: SourceFiles, theirs: SourceFiles, conflicts: readonly string[]): string {
  const both = Object.keys(ours).filter((path) => theirs[path] !== undefined && ours[path] !== theirs[path] && ours[path] !== base[path] && theirs[path] !== base[path]);
  return lines(...both.sort().reverse().flatMap((path) => [
    `Auto-merging ${path}`,
    ...conflicts.includes(path) ? [`CONFLICT (${path in base ? "content" : "add/add"}): Merge conflict in ${path}`] : [],
  ]), conflicts.length > 0 ? "Automatic merge failed; fix conflicts and then commit the result." : "Merge made by the 'recursive' strategy.");
}

export function overwrittenWords(changed: readonly string[], untracked: readonly string[], by: "merge" | "checkout" = "merge"): string {
  const before = by === "merge" ? "merge" : "switch branches";
  return (changed.length > 0 ? lines(`error: Your local changes to the following files would be overwritten by ${by}:`, ...changed.map((path) => `\t${path}`), `Please, commit your changes or stash them before you can ${before}.`) : "")
    + (untracked.length > 0 ? lines(`error: The following untracked working tree files would be overwritten by ${by}:`, ...untracked.map((path) => `\t${path}`), `Please move or remove them before you can ${before}.`) : "")
    + lines("Aborting");
}

const HOW_TO_RESOLVE = ["hint: Fix them up in the work tree, and then use 'git add/rm <file>'", "hint: as appropriate to mark resolution and make a commit.", "fatal: Exiting because of an unresolved conflict."];

export const cannotCommitWords = (unmerged: readonly string[]) =>
  lines(...unmerged.map((path) => `U\t${path}`), "error: commit is not possible because you have unmerged files.", ...HOW_TO_RESOLVE);

export const cannotMergeWords = (unmerged: boolean) => unmerged
  ? lines("error: merge is not possible because you have unmerged files.", ...HOW_TO_RESOLVE)
  : lines("fatal: You have not concluded your merge (MERGE_HEAD exists).", "Please, commit your changes before you can merge.");

export const cannotPullWords = (unmerged: boolean) => unmerged
  ? lines("error: Pull is not possible because you have unmerged files.", ...HOW_TO_RESOLVE)
  : lines("error: You have not concluded your merge (MERGE_HEAD exists).", "hint: Please, commit your changes before merging.", "fatal: Exiting because of unfinished merge.");

/** "Tue Nov 17 09:00:00 2015 -0600" */
function dateWords({ timestamp, timezoneOffset }: CommitInfo["author"]): string {
  const [, day, date, month, year, time] = /^(\w+), 0?(\d+) (\w+) (\d+) ([\d:]+)/.exec(new Date((timestamp - timezoneOffset * 60) * 1000).toUTCString())!;
  const zone = String(Math.abs(timezoneOffset) / 60 * 100).padStart(4, "0");
  return `${day} ${month} ${date} ${time} ${year} ${timezoneOffset > 0 ? "-" : "+"}${zone}`;
}

export const logWords = (commits: readonly CommitInfo[], oneline: boolean) => oneline
  ? lines(...commits.map(({ commit, message }) => `${yellow(short(commit))} ${message.split("\n")[0]}`))
  : commits.map(({ commit, parents, author, message }) => lines(
    yellow(`commit ${commit}`),
    ...parents.length > 1 ? [`Merge: ${parents.map(short).join(" ")}`] : [],
    `Author: ${author.name} <${author.email}>`, `Date:   ${dateWords(author)}`, "", ...message.split("\n").map((line) => `    ${line}`),
  )).join("\n");

/** Git's own help has more commands. These are the ones that work here. */
export const helpWords = (withBranches: boolean) => !withBranches ? HELP : HELP
  .replace("   checkout ", "   branch     List, create, or delete branches\n   checkout ")
  .replace("commit and working tree, etc\n", "commit and working tree, etc\n   merge      Join two or more development histories together\n")
  .replace("   pull  ", "   fetch      Download objects and refs from another repository\n   pull  ");

const HELP = `usage: git [--version] [--help] [-C <path>] [-c name=value]
           <command> [<args>]

These are common Git commands used in various situations:

work on the current change (see also: git help everyday)
   add        Add file contents to the index
   reset      Reset current HEAD to the specified state

examine the history and state (see also: git help revisions)
   log        Show commit logs
   status     Show the working tree status

grow, mark and tweak your common history
   checkout   Switch branches or restore working tree files
   commit     Record changes to the repository
   diff       Show changes between commits, commit and working tree, etc

collaborate (see also: git help workflows)
   pull       Fetch from and integrate with another repository or a local branch
   push       Update remote refs along with associated objects
`;
