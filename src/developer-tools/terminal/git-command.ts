// SPIKE. The git command of Rash. The repository does the work, and git-words.ts says what happened.

import type { defineCommand } from "just-bash/browser";
import type { SourceFiles } from "../../shared/computer.ts";
import { commitOf, currentBranch, headOf, MASTER, type Refs, upstreamOf } from "../branches.ts";
import type { CommitInfo } from "../git/objects.ts";
import type { GitAnswer } from "../repository.ts";
import { changedFiles, type DeveloperState, stagedFiles, without } from "../state.ts";
import { BRANCH_COMMANDS, createBranchCommands, fail, ok } from "./git-branches.ts";
import * as say from "./git-words.ts";
import type { ShellTools } from "./shell.ts";

export type Context = Parameters<Parameters<typeof defineCommand>[1]>[1];

/** Real commands that this game does not have. The words are ours, because Git would simply do them. */
const REAL = new Set("am apply archive bisect branch cherry-pick clean clone config describe fetch format-patch gc grep init merge mv rebase reflog remote revert rm show stash submodule tag".split(" "));

/** What the player may use. Tab offers these. Days from before branches (PC-11) have fewer. */
const OLD_COMMANDS = ["add", "checkout", "commit", "diff", "log", "pull", "push", "reset", "status"];
export const commandsIn = ({ refs }: Pick<DeveloperState, "refs">): readonly string[] => refs ? BRANCH_COMMANDS : OLD_COMMANDS;

interface Options {
  readonly tools: ShellTools;
  readonly state: () => DeveloperState;
  /** After 5 pm. */
  readonly isLate: () => boolean;
  /** Changes the player's files. */
  readonly write: (files: SourceFiles) => void;
  readonly repo: string;
}

export function createGitCommand({ tools, state, isLate, write, repo }: Options) {
  const { repository } = tools;
  const hasBranches = () => state().refs !== undefined;
  const switchedOff = (what: string) => {
    const allowed = commandsIn(state());
    return fail(`git: '${what}' is switched off on this computer. IT has approved ${allowed.slice(0, -1).join(", ")} and ${allowed.at(-1)}.\n`);
  };

  /** How far a branch is from its branch on the server, as far as the player's computer knows. */
  async function distanceOf(branch: string): Promise<say.Distance> {
    const { log, contains } = await repository.git();
    const mine = commitOf(state(), "local", branch)!;
    const upstream = upstreamOf(state(), branch);
    const theirs = upstream === null ? undefined : commitOf(state(), "tracked", upstream);
    if (theirs === undefined) {
      return { ahead: 0, behind: 0, upstream: upstream && `origin/${upstream}`, gone: upstream !== null };
    }
    /** How many commits `one` has that `other` does not have. */
    const count = async (one: string, other: string) => {
      let result = 0;
      for (const { commit } of one === other ? [] : await log(one)) {
        result += await contains(other, commit) ? 0 : 1;
      }
      return result;
    };
    return { ahead: await count(mine, theirs), behind: await count(theirs, mine), upstream: `origin/${upstream}` };
  }

  /** The conflicts that wait for `git add`. A file that is gone needs no decision any more. */
  const unmergedIn = (staged: SourceFiles) => {
    const { files, merge } = state();
    return merge?.conflicts.filter((path) => !(path in staged) && path in files) ?? [];
  };

  /** `staged`: another staging area than the current one. */
  async function situation(staged = stagedFiles(state())): Promise<say.Situation> {
    const { files, committed, merge } = state();
    const { filesAt, mergeBase } = await repository.git();
    const unmerged = unmergedIn(staged);
    const later = changedFiles({ files, committed: staged }).filter(({ path }) => !unmerged.includes(path));
    const base = merge && await filesAt((await mergeBase(headOf(state()), merge.theirs))!);
    return {
      ...await distanceOf(currentBranch(state())),
      branch: currentBranch(state()),
      merging: merge !== null,
      unmerged: unmerged.map((path) => ({ path, added: !(path in base!) })),
      staged: changedFiles({ files: staged, committed }).filter(({ path }) => !unmerged.includes(path)),
      unstaged: later.filter(({ change }) => change !== "new"),
      untracked: later.filter(({ change }) => change === "new").map(({ path }) => path),
      tracked: [...Object.keys(staged), ...unmerged],
    };
  }

  const branches = createBranchCommands({
    tools, state, isLate, switchedOff, distanceOf, unmerged: () => unmergedIn(stagedFiles(state())),
  });

  /** The words for the ends of a push and a pull that have none of their own here. */
  const failed = ({ text }: GitAnswer) => fail(`fatal: ${text}\n`, 128);

  /** The staging area after the files that `chosen` picks went into it as they are now. */
  function withFiles(chosen: (path: string, tracked: boolean) => boolean): SourceFiles {
    const { files } = state();
    const staged = stagedFiles(state());
    const unmerged = unmergedIn(staged);
    const paths = Object.keys({ ...staged, ...files }).filter((path) => chosen(path, path in staged || unmerged.includes(path)));
    return { ...without(staged, paths), ...Object.fromEntries(paths.filter((path) => path in files).map((path) => [path, files[path]!])) };
  }

  function add(rest: readonly string[], inRepo: (path: string) => string) {
    const flag = rest.find((arg) => arg.startsWith("-") && !/^(--|-A|--all|-u|--update|-v|--verbose)$/.test(arg));
    if (flag) {
      return switchedOff(`add ${flag}`);
    }
    const paths = rest.filter((arg) => !arg.startsWith("-"));
    const onlyTracked = rest.some((arg) => arg === "-u" || arg === "--update");
    if (paths.length === 0 && !onlyTracked && !rest.includes("-A") && !rest.includes("--all")) {
      return fail("Nothing specified, nothing added.\nMaybe you wanted to say 'git add .'?\n", 0);
    }
    const outside = paths.find((path) => inRepo(path) === OUTSIDE);
    if (outside !== undefined) {
      return fail(`fatal: ${outside}: '${outside}' is outside repository\n`, 128);
    }
    const known = Object.keys({ ...state().files, ...stagedFiles(state()) });
    const unknown = paths.find((path) => !known.some((file) => isIn(inRepo(path), file)));
    if (unknown !== undefined) {
      return fail(`fatal: pathspec '${unknown}' did not match any files\n`, 128);
    }
    repository.stage(withFiles((file, tracked) => (tracked || !onlyTracked) && (paths.length === 0 || paths.some((path) => isIn(inRepo(path), file)))));
    return ok("");
  }

  async function reset(rest: readonly string[], inRepo: (path: string) => string) {
    const flag = rest.find((arg) => arg.startsWith("-") && !/^(--|-q|--quiet|--mixed)$/.test(arg));
    const [first, ...others] = rest.filter((arg) => arg === "--" || !arg.startsWith("-"));
    if (flag || first && /^(HEAD[~^@]|origin\b|master\b|[0-9a-f]{7,40}$)/.test(first)) {
      return switchedOff(`reset ${flag ?? first}`);
    }
    const { files, committed, merge } = state();
    const paths = (first === "HEAD" || first === "--" ? others : first ? [first, ...others] : []).filter((arg) => arg !== "--");
    const missing = first === "HEAD" || rest.includes("--") ? undefined : paths.find((path) => !Object.keys(files).some((file) => isIn(inRepo(path), file)));
    if (missing !== undefined) {
      return fail(`fatal: ambiguous argument '${missing}': unknown revision or path not in the working tree.\nUse '--' to separate paths from revisions, like this:\n'git <command> [<revision>...] -- [<file>...]'\n`, 128);
    }
    if (merge && paths.length === 0) {
      return switchedOff("reset during a merge"); // It would end the merge, and the game cannot do that yet.
    }
    const staged = stagedFiles(state());
    const back = Object.keys({ ...staged, ...committed }).filter((file) => paths.length === 0 || paths.some((path) => isIn(inRepo(path), file)));
    repository.stage({ ...without(staged, back), ...without(committed, Object.keys(committed).filter((file) => !back.includes(file))) });
    const { unstaged, unmerged } = await situation();
    return ok(rest.some((arg) => arg === "-q" || arg === "--quiet") ? "" : say.resetWords(unstaged, unmerged));
  }

  async function commit(rest: readonly string[], folder: string) {
    const messages: string[] = [];
    for (let index = 0; index < rest.length; index++) {
      const arg = rest[index]!;
      if (/^-a?m$/.test(arg)) {
        messages.push(rest[++index] ?? "");
      } else if (arg.startsWith("--message=")) {
        messages.push(arg.slice("--message=".length));
      } else if (!/^(-a|--all|-q|--quiet|--no-edit)$/.test(arg)) {
        return switchedOff(`commit ${arg.startsWith("-") ? arg : "<file>"}`);
      }
    }
    const all = rest.some((arg) => arg === "-a" || arg === "-am" || arg === "--all");
    const staged = all ? withFiles((_file, tracked) => tracked) : stagedFiles(state());
    const now = await situation(staged);
    if (now.merging && rest.includes("--no-edit")) {
      messages.push(state().merge?.message ?? say.MERGE_MESSAGE);
    }
    if (now.unmerged.length > 0) {
      return fail(say.cannotCommitWords(now.unmerged.map(({ path }) => path)), 128);
    }
    if (!now.merging && now.staged.length === 0) {
      return { ...ok(say.statusWords(now, folder, false)), exitCode: 1 };
    }
    if (messages.length === 0) {
      return fail("error: Terminal is dumb, but EDITOR unset\nPlease supply the message using either -m or -F option.\n");
    }
    const message = messages.join("\n\n");
    if (!message.trim()) {
      return fail("Aborting commit due to empty commit message.\n");
    }
    const answer = await tools.git(() => repository.commit(message, staged));
    if (answer.outcome !== "committed") {
      return failed(answer);
    }
    const { filesAt } = await repository.git();
    const head = headOf(state());
    return ok(say.committedWords(now.branch, head, message, now.merging ? "" : say.summaryWords(await filesAt(headOf(answer.before)), await filesAt(head))));
  }

  // Git writes most of a push and a pull to stderr. Here it goes to stdout, because this window shows stdout first.
  async function push(rest: readonly string[]) {
    const [remote = "origin", branch = "master"] = rest.filter((arg) => !arg.startsWith("-"));
    if (remote !== "origin") {
      return fail(say.noRemoteWords(remote), 128);
    }
    if (branch !== "master" && branch !== "HEAD") {
      return fail(`error: src refspec ${branch} does not match any.\nerror: failed to push some refs to '${say.REMOTE}'\n`);
    }
    const answer = await tools.git(() => repository.push());
    const { before: { branches: before } } = answer;
    switch (answer.outcome) {
      case "pushed":
        return ok(say.pushedWords(before.server, before.master));
      case "nothing new":
        return ok("Everything up-to-date\n");
      case "behind":
      case "merge not finished": // To the server, this is only a branch that lacks its newest commits.
        return fail(say.rejectedWords(before.origin === before.server, rest.some((arg) => arg === "-f" || arg === "--force")));
      default:
        return failed(answer);
    }
  }

  async function pull(rest: readonly string[]) {
    const [remote = "origin", name] = rest.filter((arg) => !arg.startsWith("-"));
    if (!hasBranches()) {
      return bringIn(() => repository.pull(say.MERGE_MESSAGE), () => state().branches.origin);
    }
    const flag = rest.find((arg) => arg.startsWith("-") && !/^(--no-edit|-v|--verbose|-q|--quiet)$/.test(arg));
    const branch = currentBranch(state());
    const from = name ?? upstreamOf(state(), branch);
    if (flag) {
      return switchedOff(`pull ${flag}`);
    }
    if (remote !== "origin") {
      return fail(say.noRemoteWords(remote), 128);
    }
    if (name !== undefined && !commitOf(state(), "server", name)) {
      return fail(`fatal: Couldn't find remote ref ${name}\n`);
    }
    if (!state().merge && (from === null || !commitOf(state(), "server", from))) {
      const before: Refs = state();
      await tools.git(() => repository.fetch());
      return fail(say.fetchedWords(before, state()) + (from === null ? say.noUpstreamWords(branch)
        : `Your configuration specifies to merge with the ref 'refs/heads/${from}'\nfrom the remote, but no such ref was fetched.\n`));
    }
    const message = say.mergeMessageFor(say.pulledFrom(from ?? MASTER), branch);
    return bringIn(() => repository.pull(message, from ?? undefined), () => commitOf(state(), "tracked", from!)!, name);
  }

  /** PC-11 */
  async function merge(rest: readonly string[]) {
    const messages: string[] = [];
    const names: string[] = [];
    let mode: "--ff" | "--no-ff" | "--ff-only" = "--ff";
    for (let index = 0; index < rest.length; index++) {
      const arg = rest[index]!;
      if (arg === "-m") {
        messages.push(rest[++index] ?? "");
      } else if (arg === "--ff" || arg === "--no-ff" || arg === "--ff-only") {
        mode = arg;
      } else if (arg === "--abort") {
        return state().merge ? (await tools.git(repository.abortMerge), ok("")) : fail("fatal: There is no merge to abort (MERGE_HEAD missing).\n", 128);
      } else if (arg.startsWith("-") && arg !== "--no-edit") {
        return switchedOff(`merge ${arg}`);
      } else if (!arg.startsWith("-")) {
        names.push(arg);
      }
    }
    const [name, ...more] = names;
    if (state().merge) {
      return fail(say.cannotMergeWords((await situation()).unmerged.length > 0), 128);
    }
    if (more.length > 0) {
      return switchedOff("merge with more than one branch");
    }
    const branch = currentBranch(state());
    // Without a name, Git takes the branch on the server.
    const from = name ?? (upstreamOf(state(), branch) && `origin/${upstreamOf(state(), branch)}`);
    const commit = from ? await branches.commitFor(from) : undefined;
    if (!from) {
      return fail("fatal: No default upstream defined for the current branch.\n", 128);
    }
    if (!commit) {
      return fail(`merge: ${from} - not something we can merge\n`);
    }
    const { contains } = await repository.git();
    const head = headOf(state());
    if (mode === "--ff-only" && !await contains(commit, head) && !await contains(head, commit)) {
      return fail("fatal: Not possible to fast-forward, aborting.\n", 128);
    }
    const what = commitOf(state(), "local", from) ? `branch '${from}'` : from.startsWith("origin/") && commitOf(state(), "tracked", from.slice(7)) ? `remote-tracking branch '${from}'` : `commit '${from}'`;
    const message = messages.join("\n\n") || say.mergeMessageFor(what, branch);
    return bringIn(() => repository.merge(from, commit, message, mode !== "--no-ff"), () => commit);
  }

  /** The words for what a pull or a merge did. `theirs`: the commit that came in. `asked`: the branch after `git pull origin`. */
  async function bringIn(command: () => Promise<GitAnswer>, theirsNow: () => string, asked?: string) {
    const { staged, unstaged, untracked } = await situation();
    const answer = await tools.git(command);
    const { before, outcome } = answer;
    const { merge } = state();
    const { filesAt, mergeBase, contains } = await repository.git();
    if (outcome === "merge not finished") {
      return fail(say.cannotPullWords((await situation()).unmerged.length > 0), 128);
    }
    const [old, master, origin] = [headOf(before), headOf(state()), theirsNow()];
    const fetched = say.fetchedWords(before, state(), asked);
    const filesOf = async (...commits: readonly string[]): Promise<SourceFiles[]> => Promise.all(commits.map(filesAt));
    switch (outcome) {
      case "nothing new":
        return ok(`${fetched}Already up-to-date.\n`);
      case "fast-forward": {
        const [then, now] = await filesOf(old, master);
        return ok(`${fetched}${say.updatingWords(old, master)}Fast-forward\n${say.summaryWords(then!, now!, true)}`);
      }
      case "merged":
      case "conflicts": {
        const [base, ours, theirs, now] = await filesOf((await mergeBase(old, origin))!, old, origin, master);
        const words = fetched + say.mergingWords(base!, ours!, theirs!, merge?.conflicts ?? []);
        return outcome === "merged" ? ok(words + say.summaryWords(ours!, now!, true)) : { ...ok(words), exitCode: 1 };
      }
      case "changes in the way": {
        // The game refuses every pull while there are changes. Git only does it when the pull needs the same files.
        const [base, theirs] = await filesOf((await mergeBase(master, origin))!, origin);
        const mine = [...new Set([...staged, ...unstaged].map(({ path }) => path))].sort();
        const needed = (path: string) => theirs![path] !== base![path];
        const some = [...mine, ...untracked].some(needed);
        const [changed, inTheWay] = [mine, untracked].map((paths) => paths.filter((path) => !some || needed(path)));
        const forward = await contains(origin, master);
        return { stdout: fetched + (forward ? say.updatingWords(master, origin) : ""), stderr: say.overwrittenWords(changed!, inTheWay!), exitCode: forward ? 1 : 128 };
      }
      default:
        return failed(answer);
    }
  }

  /** `git diff master..` and the like (PC-11). Null when the player named no commits. */
  async function commitsToCompare(rest: readonly string[]): Promise<{ before: SourceFiles; after: SourceFiles; paths: readonly string[] } | null> {
    const words = rest.filter((arg) => !arg.startsWith("-") || arg === "--");
    const end = words.indexOf("--");
    const [first = "", second = ""] = end < 0 ? words : words.slice(0, end);
    const range = /^(.*?)(\.{2,3})(.*)$/.exec(first);
    const [from, to] = await Promise.all((range ? [range[1] || "HEAD", range[3] || "HEAD"] : [first, second]).map((name) => name ? branches.commitFor(name) : undefined));
    if (!from || range && !to || first === "HEAD" && !to) {
      return null;
    }
    const { filesAt, mergeBase } = await repository.git();
    const base = range?.[2] === "..." ? await mergeBase(from, to!) ?? from : from;
    const { files } = state();
    const known = { ...await filesAt(base), ...state().committed, ...stagedFiles(state()) };
    return {
      before: await filesAt(base),
      after: to ? await filesAt(to) : Object.fromEntries(Object.entries(files).filter(([path]) => path in known)),
      paths: words.filter((word) => word !== "--").slice(range || !to ? 1 : 2),
    };
  }

  /** Without arguments: what is not staged yet. "--cached": what is. "HEAD": both. */
  async function diff(rest: readonly string[], inRepo: (path: string) => string, ctx: Context) {
    const compared = hasBranches() ? await commitsToCompare(rest) : null;
    if (compared) {
      let text = "";
      for (const { path, change } of changedFiles({ files: compared.after, committed: compared.before })) {
        if (compared.paths.length === 0 || compared.paths.some((wanted) => isIn(inRepo(wanted), path))) {
          text += await writeDiff(ctx, path, change, compared.before[path] ?? "", compared.after[path] ?? "");
        }
      }
      return ok(text);
    }
    const { files, committed } = state();
    const staged = stagedFiles(state());
    const unmerged = unmergedIn(staged);
    const cached = rest.some((arg) => arg === "--cached" || arg === "--staged");
    const sinceCommit = cached || rest.includes("HEAD");
    const before = sinceCommit ? committed : { ...committed, ...staged };
    const after = cached ? staged : files;
    const known = (path: string) => path in staged || unmerged.includes(path) || sinceCommit && path in committed;
    const paths = rest.filter((arg) => arg !== "HEAD" && !arg.startsWith("-")).map(inRepo);
    const parts: string[] = [];
    for (const { path, change } of changedFiles({ files: after, committed: before })) {
      if (!known(path) || paths.length > 0 && !paths.some((wanted) => isIn(wanted, path))) {
        continue; // Git leaves files out that it does not know yet.
      }
      if (cached && unmerged.includes(path)) {
        parts.push(`* Unmerged path ${path}\n`);
        continue;
      }
      parts.push(await writeDiff(ctx, path, change, before[path] ?? "", after[path] ?? ""));
    }
    return ok(parts.join(""));
  }

  /** `git log`, also of another branch, or as "master..HEAD" (PC-11). */
  async function log(rest: readonly string[]) {
    const [, limit] = /(?:^| )-(?:n ?)?(\d+)/.exec(rest.join(" ")) ?? [];
    const name = hasBranches() ? rest.find((arg, index) => !arg.startsWith("-") && rest[index - 1] !== "-n") : undefined;
    const range = /^(.*?)\.\.(.*)$/.exec(name ?? "");
    const [from, to] = [range?.[1] || (range ? "HEAD" : undefined), range ? range[2] || "HEAD" : name];
    const [older, newer] = await Promise.all([from, to].map((one) => one ? branches.commitFor(one) : undefined));
    if (from && !older || to && !newer) {
      return fail(`fatal: ambiguous argument '${name}': unknown revision or path not in the working tree.\nUse '--' to separate paths from revisions, like this:\n'git <command> [<revision>...] -- [<file>...]'\n`, 128);
    }
    const commits: readonly CommitInfo[] = older && newer ? await repository.commitsSince(older, newer)
      : newer ? await (await repository.git()).log(newer) : await repository.history();
    return ok(say.logWords(commits.slice(0, limit ? Number(limit) : undefined), rest.includes("--oneline")));
  }

  async function checkout(rest: readonly string[], inRepo: (path: string) => string) {
    const moved = hasBranches() ? await branches.checkout(rest) : null;
    if (moved) {
      return moved;
    }
    const [first, ...others] = rest;
    const { files, committed } = state();
    const staged = stagedFiles(state());
    const now = await situation();
    if (first?.startsWith("-") && first !== "--") {
      return switchedOff(`checkout ${first}`);
    }
    const fromHead = first === "HEAD" && others.length > 0;
    if (first === undefined || first === "master" || first === "HEAD" && !fromHead) {
      if (now.unmerged.length > 0) {
        return fail(`${now.unmerged.map(({ path }) => `${path}: needs merge\n`).join("")}error: you need to resolve your current index first\n`);
      }
      const changed = changedFiles({ files: without(files, now.untracked), committed })
        .map(({ path, change }) => `${{ changed: "M", new: "A", deleted: "D" }[change]}\t${path}\n`).join("");
      return ok(`${changed}${first === "master" ? "Already on 'master'\n" : ""}${say.branchWords(now)}`);
    }
    // Files come back from the staging area, or from the last commit after "HEAD".
    const source = fromHead ? committed : staged;
    const wanted = (fromHead ? others : rest).filter((arg) => arg !== "--");
    const known = [...Object.keys(source), ...fromHead ? [] : now.unmerged.map(({ path }) => path)];
    const missing = wanted.find((path) => !known.some((file) => isIn(inRepo(path), file)));
    if (missing !== undefined) {
      return fail(`error: pathspec '${missing}' did not match any file(s) known to git.\n`);
    }
    const paths = known.filter((file) => wanted.some((path) => isIn(inRepo(path), file)));
    const unmerged = fromHead ? [] : now.unmerged.filter(({ path }) => paths.includes(path));
    if (unmerged.length > 0) {
      return fail(unmerged.map(({ path }) => `error: path '${path}' is unmerged\n`).join(""));
    }
    const back = Object.fromEntries(paths.map((path) => [path, source[path]!]));
    write({ ...files, ...back });
    if (fromHead) {
      repository.stage({ ...staged, ...back });
    }
    return ok("");
  }

  return async ([command, ...rest]: readonly string[], ctx: Context) => {
    if (command === undefined || command === "help" || command === "--help") {
      return { ...ok(say.helpWords(hasBranches())), exitCode: command ? 0 : 1 };
    }
    if (command === "--version") {
      return ok("git version 2.6.3\n");
    }
    const commands = commandsIn(state());
    if (REAL.has(command) && !commands.includes(command)) {
      return switchedOff(command);
    }
    if (command === "blame") {
      return fail("The bank has a blameless culture. It is mostly your name anyway.\n");
    }
    if (![...commands, "rev-parse"].includes(command)) {
      return fail(`git: '${command}' is not a git command. See 'git --help'.\n`);
    }
    if (!`${ctx.cwd}/`.startsWith(`${repo}/`)) {
      return fail("fatal: Not a git repository (or any of the parent directories): .git\n", 128);
    }
    const missing = rest.find((arg) => /^--(rebase|abort)$/.test(arg));
    if (missing && !(command === "merge" && missing === "--abort")) {
      return switchedOff(`${command} ${missing}`);
    }
    const inRepo = (path: string) => {
      const full = ctx.fs.resolvePath(ctx.cwd, path);
      return full === repo ? "" : full.startsWith(`${repo}/`) ? full.slice(repo.length + 1) : OUTSIDE;
    };
    const folder = ctx.cwd.slice(repo.length + 1);
    switch (command) {
      case "add":
        return add(rest, inRepo);
      case "checkout":
        return checkout(rest, inRepo);
      case "commit":
        return commit(rest, folder);
      case "diff":
        return diff(rest, inRepo, ctx);
      case "log":
        return log(rest);
      case "pull":
        return pull(rest);
      case "push":
        return hasBranches() ? branches.push(rest) : push(rest);
      case "branch":
        return branches.branch(rest);
      case "fetch":
        return branches.fetch(rest);
      case "merge":
        return merge(rest);
      case "reset":
        return reset(rest, inRepo);
      case "rev-parse":
        return ok(`${rest.includes("--abbrev-ref") ? currentBranch(state()) : headOf(state())}\n`);
      default:
        return ok(say.statusWords(await situation(), folder));
    }
  };
}

/** How one file changed, in the words of `git diff`. */
export async function writeDiff(ctx: Context, path: string, change: "changed" | "new" | "deleted", old: string, now: string): Promise<string> {
  await ctx.fs.writeFile("/tmp/.old", old);
  await ctx.fs.writeFile("/tmp/.new", now);
  const { stdout } = await ctx.exec!("diff -u /tmp/.old /tmp/.new", { cwd: "/" });
  await ctx.fs.rm("/tmp/.old");
  await ctx.fs.rm("/tmp/.new");
  const oldLines = old.split("\n");
  const body = stdout.replace(/\n$/, "").split("\n").slice(2).map((line) => {
    const hunk = /^@@ -(\d+)/.exec(line);
    if (hunk) {
      // After the numbers, Git names the last line above that starts at the left edge, such as the class.
      const above = oldLines.slice(0, Math.max(0, Number(hunk[1]) - 1)).findLast((text) => /^[A-Za-z_$]/.test(text));
      return say.cyan(line) + (above ? ` ${above.trimEnd()}` : "");
    }
    return line.startsWith("+") ? say.green(line) : line.startsWith("-") ? say.red(line) : line;
  });
  const none = "0000000";
  const index = `index ${change === "new" ? none : await blobId(old)}..${change === "deleted" ? none : await blobId(now)}`;
  return [
    `diff --git a/${path} b/${path}`,
    ...change === "changed" ? [`${index} 100644`] : [`${change === "new" ? "new" : "deleted"} file mode 100644`, index],
    ...stdout ? [`--- ${change === "new" ? "/dev/null" : `a/${path}`}`, `+++ ${change === "deleted" ? "/dev/null" : `b/${path}`}`] : [],
  ].map((line) => `${say.bold(line)}\n`).join("") + (stdout ? `${body.join("\n")}\n` : "");
}

/** Stands for a path that is not in the repository. No file has this name. */
const OUTSIDE = "\0";

/** Whether `file` is `path`, or lies in that folder. The repository's own folder is "". */
const isIn = (path: string, file: string) => path === "" || file === path || file.startsWith(`${path}/`);

/** The short name that Git gives to a file with this text. */
async function blobId(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const all = new Uint8Array([...new TextEncoder().encode(`blob ${bytes.length}\0`), ...bytes]);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-1", all));
  return [...hash.slice(0, 4)].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 7);
}
