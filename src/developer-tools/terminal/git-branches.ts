// The Git commands about branches in Rash (PC-11): branch, checkout with a branch, fetch and push. Only days with a
// protected master have them. The words are the ones of Git 2.7.4, and the lines after "remote:" are the bank's server.

import type { CommitId } from "../../shared/computer.ts";
import { branchesIn, commitOf, currentBranch, headOf, isBranchName, MASTER, type Refs, upstreamOf } from "../branches.ts";
import { whoReads } from "../pull-requests.ts";
import { changedFiles, type DeveloperState } from "../state.ts";
import * as say from "./git-words.ts";
import type { ShellTools } from "./shell.ts";

export const ok = (stdout: string) => ({ stdout, stderr: "", exitCode: 0 });
export const fail = (stderr: string, exitCode = 1) => ({ stdout: "", stderr, exitCode });
export type Answer = ReturnType<typeof ok>;

/** What IT allows on a day with a protected master. */
export const BRANCH_COMMANDS = ["add", "branch", "checkout", "commit", "diff", "fetch", "log", "merge", "pull", "push", "reset", "status"];

const COMMIT = /^[0-9a-f]{4,40}$/;

interface Options {
  readonly tools: ShellTools;
  readonly state: () => DeveloperState;
  /** After 5 pm. */
  readonly isLate: () => boolean;
  switchedOff(what: string): Answer;
  /** How far one of the player's branches is from its branch on the server. */
  distanceOf(branch: string): Promise<say.Distance>;
  /** Files with conflicts that wait for `git add`. */
  unmerged(): readonly string[];
}

export function createBranchCommands({ tools, state, isLate, switchedOff, distanceOf, unmerged }: Options) {
  const { repository } = tools;

  /** The commit that a name stands for: "master", "origin/master", "HEAD~2" or "0778ceb". */
  async function commitFor(text: string): Promise<CommitId | undefined> {
    const [, name = "", steps = ""] = /^(.*?)((?:[~^]\d*)*)$/.exec(text) ?? [];
    const { log } = await repository.git();
    let commit = name === "HEAD" || name === "@" ? headOf(state())
      : commitOf(state(), "local", name) ?? (name.startsWith("origin/") ? commitOf(state(), "tracked", name.slice("origin/".length)) : undefined);
    if (!commit && COMMIT.test(name)) {
      for (const [, tip] of [...branchesIn(state(), "local"), ...branchesIn(state(), "tracked")]) {
        commit ??= (await log(tip)).find((info) => info.commit.startsWith(name))?.commit;
      }
    }
    for (const [, sign, digits] of steps.matchAll(/([~^])(\d*)/g)) {
      const times = digits === "" ? 1 : Number(digits);
      for (let left = sign === "~" ? times : 1; left > 0 && commit; left--) {
        commit = (await log(commit, 1))[0]?.parents[sign === "~" ? 0 : times - 1];
      }
    }
    return commit;
  }

  /** Makes a branch from a branch of the server, and says that the two belong together. */
  function track(name: string, start: string | undefined): string {
    const { refs } = state();
    if (!refs || start !== `origin/${name}`) {
      return "";
    }
    repository.remember(name);
    return `Branch ${name} set up to track remote branch ${name} from origin.\n`;
  }

  async function list(rest: readonly string[]): Promise<Answer> {
    const flags = rest.join("");
    const verbose = (flags.match(/v/g) ?? []).length;
    const inOrder = (all: ReturnType<typeof branchesIn>) => all.sort(([one], [other]) => one < other ? -1 : 1);
    const [all, onlyRemote] = [/a/.test(flags), /r/.test(flags)];
    const local = onlyRemote ? [] : inOrder(branchesIn(state(), "local"));
    const remote = all || onlyRemote ? inOrder(branchesIn(state(), "tracked")) : [];
    const prefix = all ? "remotes/" : "";
    const width = Math.max(...local.map(([name]) => name.length), ...remote.map(([name]) => `${prefix}origin/${name}`.length));
    const { log } = await repository.git();
    const about = async (commit: CommitId, distance = "") =>
      verbose > 0 ? ` ${commit.slice(0, 7)} ${distance}${(await log(commit, 1))[0]!.message.split("\n")[0]}` : "";
    const wide = (name: string) => verbose > 0 ? name.padEnd(width) : name;
    const lines: string[] = [];
    for (const [name, commit] of local) {
      const isCurrent = name === currentBranch(state());
      const distance = say.shortDistance(await distanceOf(name), verbose > 1);
      lines.push(`${isCurrent ? "*" : " "} ${isCurrent ? say.green(wide(name)) : wide(name)}${await about(commit, distance)}`);
    }
    if (remote.length > 0) {
      lines.push(`  ${say.red(wide(`${prefix}origin/HEAD`))} -> origin/master`);
    }
    for (const [name, commit] of remote) {
      lines.push(`  ${say.red(wide(`${prefix}origin/${name}`))}${await about(commit)}`);
    }
    return ok(`${lines.join("\n")}\n`);
  }

  async function branch(rest: readonly string[]): Promise<Answer> {
    const names = rest.filter((arg) => !arg.startsWith("-"));
    const flags = rest.filter((arg) => arg.startsWith("-"));
    if (names.length === 0 && flags.every((flag) => /^(-[arv]+|--all|--remotes|--verbose|--list)$/.test(flag))) {
      return list(flags.map((flag) => ({ "--all": "-a", "--remotes": "-r", "--verbose": "-v", "--list": "" })[flag] ?? flag));
    }
    const isDelete = flags.length > 0 && flags.every((flag) => /^(-d|-D|--delete)$/.test(flag));
    if (flags.length > 0 && !isDelete) {
      return switchedOff(`branch ${flags[0]}`);
    }
    if (isDelete) {
      if (names.length === 0) {
        return fail("fatal: branch name required\n", 128);
      }
      const answers: Answer[] = [];
      for (const name of names) {
        answers.push(await remove(name, flags.includes("-D")));
      }
      return { stdout: answers.map(({ stdout }) => stdout).join(""), stderr: answers.map(({ stderr }) => stderr).join(""), exitCode: Math.max(...answers.map(({ exitCode }) => exitCode)) };
    }
    const [name, start = "HEAD"] = names as [string, string?];
    const commit = await commitFor(start);
    if (!isBranchName(name)) {
      return fail(`fatal: '${name}' is not a valid branch name.\n`, 128);
    }
    if (commitOf(state(), "local", name)) {
      return fail(`fatal: A branch named '${name}' already exists.\n`, 128);
    }
    if (!commit) {
      return fail(`fatal: Not a valid object name: '${start}'.\n`, 128);
    }
    await tools.git(() => repository.createBranch(name, commit));
    return ok(track(name, start));
  }

  async function remove(name: string, force: boolean): Promise<Answer> {
    const commit = commitOf(state(), "local", name);
    if (name === currentBranch(state())) {
      return fail(`error: Cannot delete the branch '${name}' which you are currently on.\n`);
    }
    if (!commit) {
      return fail(`error: branch '${name}' not found.\n`);
    }
    if (name === MASTER) {
      return switchedOff("branch -d master");
    }
    const { contains } = await repository.git();
    const onServer = upstreamOf(state(), name) ? commitOf(state(), "tracked", name) : undefined;
    const isInHead = await contains(headOf(state()), commit);
    const isMerged = onServer ? await contains(onServer, commit) : isInHead;
    if (!force && !isMerged) {
      const warning = isInHead ? `warning: not deleting branch '${name}' that is not yet merged to\n         'refs/remotes/origin/${name}', even though it is merged to HEAD.\n` : "";
      return fail(`${warning}error: The branch '${name}' is not fully merged.\nIf you are sure you want to delete it, run 'git branch -D ${name}'.\n`);
    }
    await tools.git(() => repository.deleteBranch(name, true));
    const warning = !force && !isInHead ? `warning: deleting branch '${name}' that has been merged to\n         'refs/remotes/origin/${name}', but not yet merged to HEAD.\n` : "";
    return ok(`${warning}Deleted branch ${name} (was ${commit.slice(0, 7)}).\n`);
  }

  /** `git checkout` with a branch. Null: the words are something else, such as files. */
  async function checkout(rest: readonly string[]): Promise<Answer | null> {
    const [first, ...others] = rest;
    const { refs } = state();
    let name = first === "-" ? refs?.previous ?? undefined : first;
    let start: string | undefined;
    if (first === "-b") {
      [name, start = "HEAD"] = others;
      if (!name) {
        return fail("error: switch `b' requires a value\n", 129);
      }
      if (others.length > 2) {
        return switchedOff("checkout -b with files");
      }
      if (!isBranchName(name)) {
        return fail(`fatal: '${name}' is not a valid branch name.\n`, 128);
      }
      if (commitOf(state(), "local", name)) {
        return fail(`fatal: A branch named '${name}' already exists.\n`, 128);
      }
      if (!await commitFor(start)) {
        return fail(`fatal: Cannot update paths and switch to branch '${name}' at the same time.\nDid you intend to checkout '${start}' which can not be resolved as commit?\n`, 128);
      }
    } else if (first === "-" && name === undefined) {
      return fail("error: pathspec '-' did not match any file(s) known to git.\n");
    } else if (name === undefined || name.startsWith("-") || others.length > 0) {
      return null;
    } else if (!commitOf(state(), "local", name)) {
      if (Object.keys(state().files).some((file) => file === name || file.startsWith(`${name}/`))) {
        return null;
      }
      if (commitOf(state(), "tracked", name)) {
        start = `origin/${name}`; // Git makes a branch of its own for one that only the server has.
      } else {
        return await commitFor(name) ? switchedOff("checkout without a branch") : null;
      }
    }
    const waiting = unmerged();
    if (waiting.length > 0) {
      return fail(`${waiting.map((path) => `${path}: needs merge\n`).join("")}error: you need to resolve your current index first\n`);
    }
    const isCurrent = name === currentBranch(state());
    const commit = start === undefined ? undefined : await commitFor(start);
    const target = name!;
    const answer = isCurrent ? null : await tools.git(() => repository.switchTo(target, commit));
    if (answer?.inTheWay) {
      const { changed, untracked } = answer.inTheWay;
      return fail(say.overwrittenWords(changed, untracked, "checkout"));
    }
    if (answer && !answer.good) {
      return answer.outcome === "merge not finished"
        ? fail("error: you need to resolve your current index first\n")
        : fail(`fatal: ${answer.text}\n`, 128);
    }
    const { files, committed, staged } = state();
    const known = { ...committed, ...staged };
    const mine = changedFiles({ files, committed }).filter(({ path }) => path in known)
      .map(({ path, change }) => `${{ changed: "M", new: "A", deleted: "D" }[change]}\t${path}\n`).join("");
    const words = isCurrent ? `Already on '${target}'\n` : start === undefined ? `Switched to branch '${target}'\n` : `${track(target, start)}Switched to a new branch '${target}'\n`;
    return ok(mine + words + (start === undefined ? say.branchWords(await distanceOf(target)) : ""));
  }

  async function fetch(rest: readonly string[]): Promise<Answer> {
    const flag = rest.find((arg) => arg.startsWith("-") && !/^(-p|--prune)$/.test(arg));
    const [remote = "origin", name] = rest.filter((arg) => !arg.startsWith("-"));
    if (flag) {
      return switchedOff(`fetch ${flag}`);
    }
    if (remote !== "origin") {
      return fail(say.noRemoteWords(remote), 128);
    }
    if (name !== undefined && !commitOf(state(), "server", name)) {
      return fail(`fatal: Couldn't find remote ref ${name}\n`, 128);
    }
    const before: Refs = state();
    await tools.git(() => repository.fetch(rest.some((arg) => arg === "-p" || arg === "--prune")));
    return ok(say.fetchedWords(before, state(), name));
  }

  /** The server's own lines after a push to a branch. `known`: it had a pull request before. */
  function serverSays(name: string, known: boolean): string {
    const request = tools.requests.openFor(name);
    return request ? say.remote("", known
      ? `Pull request #${request.number} has the new version. Build Mule tests it again:`
      : `Pull request #${request.number} is open. ${whoReads(isLate())}:`, "", `    hitch show ${request.number}`, "") : "";
  }

  async function push(rest: readonly string[]): Promise<Answer> {
    const flag = rest.find((arg) => arg.startsWith("-") && !/^(-u|--set-upstream|-f|--force|-d|--delete|-v|--verbose|-q|--quiet)$/.test(arg));
    const has = (...names: readonly string[]) => rest.some((arg) => names.includes(arg));
    const [remote = "origin", spec, ...more] = rest.filter((arg) => !arg.startsWith("-"));
    const current = currentBranch(state());
    if (flag || more.length > 0) {
      return switchedOff(`push ${flag ?? "with more than one branch"}`);
    }
    if (remote !== "origin") {
      return fail(say.noRemoteWords(remote), 128);
    }
    if (spec === undefined && !upstreamOf(state(), current) && !has("-u", "--set-upstream")) {
      return fail(`fatal: The current branch ${current} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream origin ${current}\n\n`, 128);
    }
    const target = has("-d", "--delete") ? `:${spec ?? ""}` : spec ?? current;
    const [from = "", to = from === "HEAD" ? current : from] = target.split(":");
    if (from === "") {
      return removeOnServer(to);
    }
    const branchName = from === "HEAD" ? current : from;
    if (!commitOf(state(), "local", branchName)) {
      return fail(`error: src refspec ${from} does not match any.\nerror: failed to push some refs to '${say.REMOTE}'\n`);
    }
    if (to === MASTER && branchName !== MASTER) {
      const { contains } = await repository.git();
      return await contains(state().branches.server, commitOf(state(), "local", branchName)!) ? ok("Everything up-to-date\n") : fail(say.protectedWords(from, branchName, tools.ticketNumber()));
    }
    if (to !== branchName) {
      return switchedOff("push to a branch with another name");
    }
    const before: Refs = state();
    const known = tools.requests.openFor(branchName) !== undefined;
    const old = commitOf(before, "server", to);
    const connect = has("-u", "--set-upstream");
    const force = has("-f", "--force");
    const answer = await tools.git(() => repository.push({ branch: branchName, connect, force, anyway: true }));
    const connected = connect && branchName !== MASTER ? `Branch ${branchName} set up to track remote branch ${branchName} from origin.\n` : "";
    switch (answer.outcome) {
      case "pushed": {
        const now = commitOf(state(), "server", to)!;
        const isForced = old !== undefined && !await (await repository.git()).contains(now, old);
        return ok(serverSays(branchName, known) + say.pushedBranchWords(from, to, old, now, isForced) + connected);
      }
      case "nothing new":
        return ok(`Everything up-to-date\n${connected}`);
      case "protected":
        return fail(say.protectedWords(from, null, tools.ticketNumber()));
      case "behind":
        return fail(say.rejectedWords(commitOf(before, "tracked", to) === old, false, to));
      default:
        return fail(`fatal: ${answer.text}\n`, 128);
    }
  }

  async function removeOnServer(name: string): Promise<Answer> {
    const answer = await tools.git(() => repository.deleteOnServer(name));
    return answer.good ? ok(`To ${say.REMOTE}\n - [deleted]         ${name}\n`)
      : answer.outcome === "protected" ? fail(`${say.remote(`${MASTER} is protected. Nobody can delete it.`)}To ${say.REMOTE}\n ! [remote rejected] ${name} (pre-receive hook declined)\nerror: failed to push some refs to '${say.REMOTE}'\n`)
        : fail(`error: unable to delete '${name}': remote ref does not exist\nerror: failed to push some refs to '${say.REMOTE}'\n`);
  }

  return { commitFor, branch, checkout, fetch, push };
}
