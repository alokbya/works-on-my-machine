// The hitch command of Rash: Hitching Post, the bank's website for pull requests, without the website (PC-11). Git itself
// knows nothing about pull requests, so this command is the bank's own.

import { describeStatus, type MissionId } from "../../shared/missions.ts";
import type { Game } from "../../shared/parts.ts";
import { PEOPLE } from "../../shared/people.ts";
import { currentMission, TEST_SITE } from "../../shared/state.ts";
import { CLOSED_EARLY, closeTicket } from "../../shared/tickets.ts";
import { currentBranch, MASTER } from "../branches.ts";
import { checksOf, placeOf, type PullRequest, requestAddress, whatIsMissing } from "../pull-requests.ts";
import { changedFiles, type DeveloperState } from "../state.ts";
import { describeSeconds } from "../story-date.ts";
import { type Context, writeDiff } from "./git-command.ts";
import * as say from "./git-words.ts";
import type { ShellTools } from "./shell.ts";

/** What Tab offers after the name of the command. */
export const HITCH_COMMANDS = ["list", "show", "diff", "merge", "reply", "close", "open", "ticket"] as const;

export const HELP = `usage: hitch <command> [number]

A push to a branch opens its pull request. This is for everything after that.

   list              All pull requests
   show [number]     What it needs before the merge, and what was said about it
   diff [number]     The change
   merge [number]    Merges it into master
   reply [number] <answer>
                     Answers a question, or says why something stays as it is.
                     "show" numbers the answers
   close [number]    Closes it without a merge
   open              Opens the closed one of your branch again
   ticket            Your tickets
   ticket close [ticket]
                     Closes a ticket, also before the merge

Without a number, hitch takes the pull request of the branch that you are on, or
its ticket.
Nobody can approve their own, so there is no command for that.
`;

const MARK = { ok: say.green("[x]"), no: say.red("[!]"), wait: "[ ]" } as const;
const ok = (stdout: string) => ({ stdout, stderr: "", exitCode: 0 });
const fail = (stderr: string) => ({ stdout: "", stderr: `hitch: ${stderr}\n`, exitCode: 1 });

interface Options {
  readonly game: Game;
  readonly tools: ShellTools;
  readonly state: () => DeveloperState;
}

export function createHitchCommand({ game, tools, state }: Options) {
  const { requests, repository } = tools;
  const isLate = () => game.getState().story.stage === "late";
  const ticketOf = ({ ticket }: PullRequest) => ticket && game.missions[ticket]?.ticket;

  function list(): string {
    const all = [...state().requests ?? []].reverse();
    const wide = Math.max(...all.map(({ branch }) => branch.length));
    return all.length === 0 ? "There are no pull requests yet. A push to a branch opens one.\n"
      : all.map(({ number, status, branch, title }) => `#${String(number).padEnd(3)} ${status.padEnd(6)}  ${branch.padEnd(wide)}  ${title}\n`).join("");
  }

  async function show(request: PullRequest): Promise<string> {
    const { number, title, branch, author, openedAt, merged, status, text, comments } = request;
    const ticket = ticketOf(request);
    const isClosed = request.ticket !== undefined && describeStatus(game.getState().missions[request.ticket]) === "Closed";
    const { builds } = state();
    const lines = [
      say.bold(`Pull request #${number}: ${title}`),
      `${branch} -> ${MASTER}, by ${author}, ${describeSeconds(openedAt)}`,
      ...ticket ? [`Ticket ${ticket.number}: ${ticket.subject}${isClosed ? " (closed)" : ""}`] : [],
      requestAddress(number),
      ...text ? ["", text] : [],
      "",
    ];
    if (status === "open") {
      const conflicts = await repository.conflictsWithMaster(request.head);
      const missing = whatIsMissing(request, builds, conflicts, isLate());
      lines.push(...checksOf(request, builds, conflicts, isLate()).map((check) => `${MARK[check.is]} ${check.text}`), "", missing ?? `Ready: hitch merge ${number}`);
    } else {
      lines.push(merged ? `Merged as ${merged.commit.slice(0, 7)}, ${describeSeconds(merged.at)}.` : `Closed without a merge. "hitch open" opens it again.`);
    }
    for (const comment of comments) {
      const { from, at, text: said, approves, asksForChange, replies = [] } = comment;
      const place = placeOf(comment);
      const mark = approves ? ` (${say.green("approved")})` : asksForChange ? ` (${say.yellow("asks for a change")})` : "";
      lines.push(
        "", `${say.bold(from === "player" ? author : PEOPLE[from].name)}, ${describeSeconds(at)}${mark}`, ...place ? [`    ${place}`, ""] : [],
        ...said.split("\n").map((line) => `    ${line}`),
        ...replies.length > 0 ? ["", ...replies.map((reply, index) => `    ${index + 1}  ${reply}`), "", `Answer with: hitch reply ${number} 1`] : [],
      );
    }
    return `${lines.join("\n")}\n`;
  }

  /** `hitch ticket`, and `hitch ticket close TP-1041`. */
  function ticket([command, name]: readonly string[]) {
    const { today, missions } = game.getState();
    const known = today.filter((id) => game.missions[id] && missions[id].status !== "waiting");
    const numberOf = (id: MissionId) => game.missions[id]!.ticket.number;
    if (command === undefined) {
      return ok(known.map((id) => `${numberOf(id)}  ${describeStatus(missions[id]).padEnd(9)}  ${game.missions[id]!.ticket.subject}\n`).join("") || "No tickets yet. Enjoy it.\n");
    }
    if (command !== "close") {
      return fail(`'${command}' is nothing that hitch can do with a ticket. See 'hitch help'.`);
    }
    const id = name === undefined ? requests.current()?.ticket ?? currentMission(game.getState()) : known.find((one) => numberOf(one).toLowerCase() === name.toLowerCase());
    if (!id) {
      return fail(name === undefined ? "There is no open ticket." : `You have no ticket ${name}. "hitch ticket" shows the ones that you have.`);
    }
    if (describeStatus(missions[id]) === "Closed") {
      return fail(`${numberOf(id)} is closed already.`);
    }
    const problem = closeTicket(game, id);
    return problem ? fail(problem)
      : ok(`${numberOf(id)} is closed.\n${game.getState().missions[id].closedEarly ? `Your fix is not on ${TEST_SITE} yet. ${CLOSED_EARLY}\n` : ""}`);
  }

  async function diff(request: PullRequest, ctx: Context): Promise<string> {
    const { before, after } = await requests.compare(request);
    let text = "";
    for (const { path, change } of changedFiles({ files: after, committed: before })) {
      text += await writeDiff(ctx, path, change, before[path] ?? "", after[path] ?? "");
    }
    return text;
  }

  return async ([command = "help", ...rest]: readonly string[], ctx: Context) => {
    if (command === "help" || command === "--help") {
      return ok(HELP);
    }
    if (!state().refs) {
      return fail("IT switches pull requests on overnight. Until then, push to master as always.");
    }
    if (command === "approve") {
      return fail("You cannot approve your own pull request. Somebody else has to, and that is usually Marcus.");
    }
    if (!(HITCH_COMMANDS as readonly string[]).includes(command)) {
      return fail(`'${command}' is not a hitch command. See 'hitch help'.`);
    }
    await tools.whenReady();
    if (command === "list") {
      return ok(list());
    }
    if (command === "ticket") {
      return ticket(rest);
    }
    const branch = currentBranch(state());
    if (command === "open") {
      const answer = await requests.open(rest[0] ?? branch);
      return typeof answer === "string" ? fail(answer) : ok(`Pull request #${answer.number} is open.\n`);
    }
    const numbers = rest.map((arg) => Number(arg.replace(/^#/, "")));
    if (numbers.some((number) => !Number.isInteger(number) || number < 1)) {
      return fail(`'${rest.find((_, index) => !Number.isInteger(numbers[index]) || numbers[index]! < 1)}' is not a number.`);
    }
    const answer = command === "reply" ? numbers.pop() : undefined;
    const [number] = numbers;
    const request = number === undefined ? requests.current() : state().requests?.find((other) => other.number === number);
    if (!request) {
      return fail(number === undefined ? `${branch} has no pull request. ${branch === MASTER ? "Go to a branch, or give a number." : "Push it, and it gets one."}` : `There is no pull request #${number}.`);
    }
    switch (command) {
      case "show":
        return ok(await show(request));
      case "diff":
        return ok(await diff(request, ctx));
      case "close":
        if (request.status !== "open") {
          return fail(`Pull request #${request.number} is ${request.status} already.`);
        }
        requests.close(request.number);
        return ok(`Pull request #${request.number} is closed, and ${MASTER} stays as it was.\n`);
      case "reply": {
        const replies = request.comments.find((comment) => comment.replies)?.replies ?? [];
        const text = answer === undefined ? undefined : replies[answer - 1];
        if (!text) {
          return fail(replies.length === 0 ? "There is nothing to answer." : `Which answer? "hitch show ${request.number}" has them, from 1 to ${replies.length}.`);
        }
        requests.reply(request.number, text);
        return ok(`You: ${text}\n`);
      }
      default: { // merge
        const problem = await requests.merge(request.number);
        if (problem) {
          const hasConflicts = request.status === "open" && (await repository.conflictsWithMaster(request.head)).length > 0;
          return fail(problem + (hasConflicts ? `\n\n    git pull origin ${MASTER}` : ""));
        }
        const { commit } = state().requests!.find((other) => other.number === request.number)!.merged!;
        const ticket = ticketOf(request);
        return ok(`Merged pull request #${request.number} into ${MASTER} (${commit.slice(0, 7)}).\nBuild Mule tests ${MASTER} and puts it on ${TEST_SITE}.${ticket ? `\nIf that solves ${ticket.number}, the ticket ${game.getState().missions[request.ticket!].closedEarly ? "stays closed" : "closes by itself"}.` : ""}\n`);
      }
    }
  };
}
