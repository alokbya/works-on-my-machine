// SPIKE. The git command of Rash. The repository does the work, and git-words.ts says what happened.

import type { defineCommand } from "just-bash/browser";
import type { SourceFiles } from "../../shared/computer.ts";
import type { CommitInfo } from "../git/objects.ts";
import type { GitAnswer } from "../repository.ts";
import { changedFiles, type DeveloperState, stagedFiles, without } from "../state.ts";
import * as say from "./git-words.ts";
import type { ShellTools } from "./shell.ts";

type Context = Parameters<Parameters<typeof defineCommand>[1]>[1];

const ok = (stdout: string) => ({ stdout, stderr: "", exitCode: 0 });
const fail = (stderr: string, exitCode = 1) => ({ stdout: "", stderr, exitCode });

/** Real commands that this game does not have. The words are ours, because Git would simply do them. */
const REAL = new Set("am apply archive bisect branch cherry-pick clean clone config describe fetch format-patch gc grep init merge mv rebase reflog remote revert rm show stash submodule tag".split(" "));
const switchedOff = (what: string) =>
  fail(`git: '${what}' is switched off on this computer. IT has approved add, checkout, commit, diff, log, pull, push, reset and status.\n`);

/** What the player may use. Tab offers these. */
export const COMMANDS = ["add", "checkout", "commit", "diff", "log", "pull", "push", "reset", "status"];

interface Options {
  readonly tools: ShellTools;
  readonly state: () => DeveloperState;
  /** Changes the player's files. */
  readonly write: (files: SourceFiles) => void;
  readonly repo: string;
}

export function createGitCommand({ tools, state, write, repo }: Options) {
  const { repository } = tools;

  /** The conflicts that wait for `git add`. A file that is gone needs no decision any more. */
  const unmergedIn = (staged: SourceFiles) => {
    const { files, merge } = state();
    return merge?.conflicts.filter((path) => !(path in staged) && path in files) ?? [];
  };

  /** `staged`: another staging area than the current one. */
  async function situation(staged = stagedFiles(state())): Promise<say.Situation> {
    const { files, committed, merge, branches: { master, origin } } = state();
    const { log, contains, filesAt, mergeBase } = await repository.git();
    /** How many commits `one` has that `other` does not have. */
    const count = async (one: string, other: string) => {
      let result = 0;
      for (const { commit } of one === other ? [] : await log(one)) {
        result += await contains(other, commit) ? 0 : 1;
      }
      return result;
    };
    const unmerged = unmergedIn(staged);
    const later = changedFiles({ files, committed: staged }).filter(({ path }) => !unmerged.includes(path));
    const base = merge && await filesAt((await mergeBase(master, merge.theirs))!);
    return {
      ahead: await count(master, origin),
      behind: await count(origin, master),
      merging: merge !== null,
      unmerged: unmerged.map((path) => ({ path, added: !(path in base!) })),
      staged: changedFiles({ files: staged, committed }).filter(({ path }) => !unmerged.includes(path)),
      unstaged: later.filter(({ change }) => change !== "new"),
      untracked: later.filter(({ change }) => change === "new").map(({ path }) => path),
      tracked: [...Object.keys(staged), ...unmerged],
    };
  }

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
      messages.push(say.MERGE_MESSAGE);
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
    const { master } = state().branches;
    return ok(say.committedWords(master, message, now.merging ? "" : say.summaryWords(await filesAt(answer.before.master), await filesAt(master))));
  }

  // Git writes most of a push and a pull to stderr. Here it goes to stdout, because this window shows stdout first.
  async function push(rest: readonly string[]) {
    const [remote = "origin", branch = "master"] = rest.filter((arg) => !arg.startsWith("-"));
    if (remote !== "origin") {
      return fail(`fatal: '${remote}' does not appear to be a git repository\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.\n`, 128);
    }
    if (branch !== "master" && branch !== "HEAD") {
      return fail(`error: src refspec ${branch} does not match any.\nerror: failed to push some refs to '${say.REMOTE}'\n`);
    }
    const answer = await tools.git(repository.push);
    const { before } = answer;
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

  async function pull() {
    const { staged, unstaged, untracked } = await situation();
    const answer = await tools.git(() => repository.pull(say.MERGE_MESSAGE));
    const { before, outcome } = answer;
    const { merge, branches: { master, origin } } = state();
    const { filesAt, mergeBase, contains } = await repository.git();
    const fetched = say.fetchedWords(before.origin, origin);
    const filesOf = async (...commits: readonly string[]): Promise<SourceFiles[]> => Promise.all(commits.map(filesAt));
    switch (outcome) {
      case "nothing new":
        return ok("Already up-to-date.\n");
      case "fast-forward": {
        const [old, now] = await filesOf(before.master, master);
        return ok(`${fetched}${say.updatingWords(before.master, master)}Fast-forward\n${say.summaryWords(old!, now!, true)}`);
      }
      case "merged":
      case "conflicts": {
        const [base, ours, theirs, now] = await filesOf((await mergeBase(before.master, origin))!, before.master, origin, master);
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
      case "merge not finished":
        return fail(say.cannotPullWords((await situation()).unmerged.length > 0), 128);
      default:
        return failed(answer);
    }
  }

  /** Without arguments: what is not staged yet. "--cached": what is. "HEAD": both. */
  async function diff(rest: readonly string[], inRepo: (path: string) => string, ctx: Context) {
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
      const [old, now] = [before[path] ?? "", after[path] ?? ""];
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
      parts.push([
        `diff --git a/${path} b/${path}`,
        ...change === "changed" ? [`${index} 100644`] : [`${change === "new" ? "new" : "deleted"} file mode 100644`, index],
        ...stdout ? [`--- ${change === "new" ? "/dev/null" : `a/${path}`}`, `+++ ${change === "deleted" ? "/dev/null" : `b/${path}`}`] : [],
      ].map((line) => `${say.bold(line)}\n`).join("") + (stdout ? `${body.join("\n")}\n` : ""));
    }
    return ok(parts.join(""));
  }

  async function checkout(rest: readonly string[], inRepo: (path: string) => string) {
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
      return { ...ok(say.HELP), exitCode: command ? 0 : 1 };
    }
    if (command === "--version") {
      return ok("git version 2.6.3\n");
    }
    if (REAL.has(command)) {
      return switchedOff(command);
    }
    if (command === "blame") {
      return fail("The bank has a blameless culture. It is mostly your name anyway.\n");
    }
    if (![...COMMANDS, "rev-parse"].includes(command)) {
      return fail(`git: '${command}' is not a git command. See 'git --help'.\n`);
    }
    if (!`${ctx.cwd}/`.startsWith(`${repo}/`)) {
      return fail("fatal: Not a git repository (or any of the parent directories): .git\n", 128);
    }
    const missing = rest.find((arg) => /^--(rebase|abort)$/.test(arg));
    if (missing) {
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
      case "log": {
        const [, limit] = /(?:^| )-(?:n ?)?(\d+)/.exec(rest.join(" ")) ?? [];
        const commits: readonly CommitInfo[] = await repository.history();
        return ok(say.logWords(commits.slice(0, limit ? Number(limit) : undefined), rest.includes("--oneline")));
      }
      case "pull":
        return pull();
      case "push":
        return push(rest);
      case "reset":
        return reset(rest, inRepo);
      case "rev-parse":
        return ok(`${state().branches.master}\n`);
      default:
        return ok(say.statusWords(await situation(), folder));
    }
  };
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
