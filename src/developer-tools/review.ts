// Reads the player's change, and finds what Marcus will ask about (PPL-7). It changes no score, and the fix counts in any
// case (firm rule 3). It runs for every pull request (PC-11), before anybody knows whether the ticket is solved. On days
// from before pull requests, it runs after Build Mule has found the ticket solved.
//
//   the code when the ticket arrived ─┐
//   coworkers' commits since then ────┴─► the code without the player's work ─┐
//   the pull request, or the test site ───────────────────────────────────────┴─► the player's own lines
//
// CodeReview.cs and the rules for TypeScript below read those lines. Then the tests run twice: with the change, to find
// lines that no test reaches (Coverage.cs), and with the old code, where at least one test should fail.

import { type CommitId, REVIEW_KINDS, type ReviewKind, type ReviewRemark, type SourceFiles } from "../shared/computer.ts";
import type { GameEventOf } from "../shared/events.ts";
import type { Mission } from "../shared/formats/mission.ts";
import type { MissionId } from "../shared/missions.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { Builds } from "./builds.ts";
import { type CodeChange, type CSharp, isCSharp } from "./csharp/client.ts";
import { newLines } from "./git/conflicts.ts";
import { fileName } from "./paths.ts";
import type { PullRequest } from "./pull-requests.ts";
import type { BankRepository } from "./repository.ts";
import type { DeveloperState } from "./state.ts";

const COMMENT = /(?<!:)\/\/.*|\{?\/\*.*?(?:\*\/\}?|$)/g;
const CODE_IN_A_COMMENT = /^\{?\/[/*].*(?:;|<\/?\w[^>]*>)\s*(?:\*\/\}?)?$/;
const SWITCHED_OFF = /@ts-(?:ignore|expect-error|nocheck)/;
const FIXED_VALUE = /\b(?:19|20)\d\d-\d\d(?:-\d\d)?\b|\b\w*[iI]d\s*[=!]==?\s*["']?[1-9]\d*/;

/** What one of the player's lines in a .ts or .tsx file gives a reason to ask about. */
function* readLine(text: string, before: string, names: readonly string[]): Generator<readonly [kind: ReviewKind, name: string]> {
  const code = text.replace(COMMENT, "");
  if (CODE_IN_A_COMMENT.test(text)) {
    yield ["commented out", ""];
  }
  const value = names.find((name) => code.includes(name)) ?? FIXED_VALUE.exec(code)?.[0];
  if (value && !before.includes(value)) {
    yield ["fixed value", value];
  }
  const any = SWITCHED_OFF.exec(text)?.[0] ?? (/(?::|\bas|<)\s*any\b/.test(code) ? "any" : undefined);
  if (any) {
    yield ["any", any];
  }
  const output = /\bconsole\.\w+|\bdebugger\b/.exec(code)?.[0];
  if (output) {
    yield ["debug output", output];
  }
}

const readTypeScript = ({ before, after, lines, names }: CodeChange): ReviewRemark[] =>
  Object.entries(lines).filter(([file]) => /\.tsx?$/.test(file)).flatMap(([file, own]) => {
    const all = after[file]!.split("\n");
    return own.flatMap((line) => [...readLine(all[line]!.trim(), before[file] ?? "", names)]
      .map(([kind, name]) => ({ kind, file, line: line + 1, name, other: "" })));
  });

/** New files that are no code. Blotter and Rash can save anywhere, and a commit in Studio takes everything. */
const findNotes = ({ before, after }: CodeChange): ReviewRemark[] =>
  Object.keys(after).filter((file) => before[file] === undefined && (/\.(?:txt|log)$/i.test(file) || !fileName(file).includes(".")))
    .map((file) => ({ kind: "note", file, line: 1, name: fileName(file), other: "" }));

/** Files with tests, and what they need to run. CodeReview.cs decides it in nearly the same way. */
const isTest = (path: string, text: string): boolean => /tests\//i.test(path) || text.includes("[Test]");

/** The player's tests and pages, together with the C# from before the change. */
const withOldCode = ({ before, after }: CodeChange): SourceFiles => Object.fromEntries([
  ...Object.entries(after).filter(([path, text]) => !isCSharp(path) || isTest(path, text)),
  ...Object.entries(before).filter(([path, text]) => isCSharp(path) && !isTest(path, text)),
]);

export interface ReviewTools {
  readonly csharp: Pick<CSharp, "review" | "testChange" | "build">;
  readonly solves: Builds["solves"];
  freshDatabase(seedSql: string): Promise<Uint8Array>;
}

/** What only shows when the tests run. Where the game cannot tell, for example because the old code does not compile with the new tests, it finds nothing. */
async function runTests({ csharp, solves, freshDatabase }: ReviewTools, change: CodeChange, mission: Mission): Promise<ReviewRemark[]> {
  const oldCode = withOldCode(change);
  if (Object.entries({ ...oldCode, ...change.after }).every(([path, text]) => oldCode[path] === text && change.after[path] === text)) {
    return []; // The fix is not in the C#, and the bank has no other tests.
  }
  const database = await freshDatabase(mission.seedSql);
  const now = await csharp.testChange(change, database);
  if (!now) {
    return [];
  }
  const notRun = now.notRun.map((place) => ({ kind: "not run", ...place, other: "" }) as const);
  const before = await csharp.build(oldCode, database);
  const failedBefore = before.tests.filter(({ crash }) => crash).map(({ name }) => name);
  // A test that came with the ticket notices the mistake, also while the change does not solve it yet. Any other test that
  // still fails can belong to another ticket.
  const notices = now.tests.some(({ name, crash }) => failedBefore.includes(name) && (!crash || change.failingTests));
  if (!["passed", "tests failed"].includes(before.outcome) || notices) {
    return notRun;
  }
  // Perhaps the ticket was solved somewhere else, and this C# has nothing to do with it.
  if (await solves(oldCode, mission)) {
    return notRun;
  }
  // He says that he ran it with the old code, and that it passed. So it has to be one that did.
  const own = now.ownTests.find(({ name }) => !failedBefore.some((failed) => failed.endsWith(`.${name}`)));
  if (!own && now.ownTests.length > 0) {
    return notRun;
  }
  return [own ? { kind: "passes anyway", ...own, other: "" } : { kind: "no test", file: "", line: 1, name: "", other: "" }, ...notRun];
}

/** Every remark about a change, the most important ones first. A ticket that came with a test needs no second one. */
export async function reviewChange(tools: ReviewTools, change: CodeChange, mission: Mission): Promise<readonly ReviewRemark[]> {
  const read = [...await tools.csharp.review(change), ...readTypeScript(change), ...findNotes(change)]
    .filter(({ kind }) => kind !== "no test" || !change.failingTests);
  const has = (kind: ReviewKind, { file, name }: Partial<ReviewRemark> = {}) =>
    read.some((remark) => remark.kind === kind && (file === undefined || remark.file === file && remark.name === name));
  // One question about the same thing is enough.
  const ran = has("no test") ? [] : (await runTests(tools, change, mission).catch((error: unknown) => {
    console.warn("Marcus could not run the tests of the change.", error);
    return [];
  })).filter((remark) => remark.kind === "not run"
    ? !has("unused", remark)
    : !has("test changed") && !has("test removed"));
  return [...read, ...ran].sort((one, other) => REVIEW_KINDS.indexOf(one.kind) - REVIEW_KINDS.indexOf(other.kind));
}

/** Names in the ticket that are also in the bank's database: customers and branches. */
export function namesIn({ ticket, seedSql }: Pick<Mission, "ticket" | "seedSql">): string[] {
  const names = `${ticket.subject}\n${ticket.body}`.match(/\b\p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)+/gu) ?? [];
  return [...new Set(names)].filter((name) => seedSql.includes(`'${name}'`));
}

/** The code without the player's work: the files from before, and what each coworker's commit did to them, as [older files, newer files]. */
export const withCoworkers = (before: SourceFiles, commits: readonly (readonly [SourceFiles, SourceFiles])[]): SourceFiles =>
  Object.assign({}, before, ...commits.map(([older, newer]) => Object.fromEntries(Object.entries(newer).filter(([file, text]) => older[file] !== text))));

/** The player's own lines. */
export const ownLines = (before: SourceFiles, after: SourceFiles): CodeChange["lines"] =>
  Object.fromEntries(Object.entries(after).filter(([file, text]) => before[file] !== text)
    .map(([file, text]) => [file, newLines(before[file] ?? "", text)] as const)
    .filter(([, lines]) => lines.length > 0));

interface Options extends ReviewTools {
  readonly game: Game;
  readonly own: OwnData<DeveloperState>;
  readonly repository: Pick<BankRepository, "service" | "commitsSince" | "git">;
  whenReady(): Promise<void>;
}

export function createReviewer({ game, own, repository, whenReady, ...tools }: Options) {
  /** The last commit on the server when the ticket arrived. Every push has a build, so the builds know it. */
  function commitBefore(id: MissionId): CommitId | undefined {
    const { builds, heard } = own.getState();
    const arrived = heard[id]?.["mission/started"];
    return arrived === undefined ? undefined : builds.findLast(({ startsAt, branch }) => startsAt <= arrived && !branch)?.commit;
  }

  async function changeSince(older: CommitId, commit: CommitId, mission: Mission): Promise<CodeChange> {
    const { filesAt } = repository.service;
    const [arrived, after] = [await filesAt(older), await filesAt(commit)];
    const theirs = game.getState().today.flatMap((id) => game.missions[id]?.coworkerCommits.map(({ message }) => message.trim()) ?? []);
    const byCoworkers = await Promise.all((await repository.commitsSince(older, commit)).toReversed()
      .filter(({ message }) => theirs.includes(message))
      .map(async ({ commit: newer, parents: [parent] }) => [parent ? await filesAt(parent) : {}, await filesAt(newer)] as const));
    const before = withCoworkers(arrived, byCoworkers);
    return { before, after, lines: ownLines(before, after), names: namesIn(mission), failingTests: mission.failingTest?.file ?? "" };
  }

  async function review({ commit, solved }: Pick<GameEventOf<"site/deployed">, "commit" | "solved">): Promise<void> {
    const { today, missions } = game.getState();
    const { reviewed = [] } = own.getState();
    const id = today.find((mission) => solved.includes(mission) && missions[mission].status === "open") ?? reviewed.at(-1);
    const mission = id && game.missions[id];
    const older = id && commitBefore(id);
    if (!mission || !older || !solved.includes(id)) {
      return;
    }
    await whenReady();
    const remarks = await reviewChange(tools, await changeSince(older, commit, mission), mission);
    const state = own.getState();
    const again = state.reviewed?.includes(id) ?? false;
    if (!again) {
      own.setState({ ...state, reviewed: [...state.reviewed ?? [], id] });
    }
    game.send({ type: "code/reviewed", mission: id, remarks, again });
  }

  /**
   * The commit to compare a pull request with: where its branch left master. A second one for the same ticket is compared
   * with the code before the first one, because only there a test can fail without the fix.
   */
  async function commitBeforeRequest({ number, head, ticket }: PullRequest): Promise<CommitId> {
    const { requests = [], branches } = own.getState();
    const { log, mergeBase } = await repository.git();
    const first = requests.find((other) => other.ticket === ticket && other.status === "merged" && other.number < number);
    return first ? (await log(first.merged!.commit, 1))[0]!.parents[0]! : await mergeBase(branches.server, head) ?? branches.server;
  }

  /** PC-11. A review that fails must not stop the merge, so the event comes in any case. */
  async function readRequest(number: number): Promise<void> {
    await whenReady();
    const find = () => own.getState().requests?.find((request) => request.number === number && request.status === "open");
    const request = find();
    const head = request?.head;
    const id = request?.ticket;
    const mission = id && game.missions[id];
    const remarks = mission
      ? await commitBeforeRequest(request).then((older) => changeSince(older, request.head, mission)).then((change) => reviewChange(tools, change, mission)).catch((error: unknown) => {
        console.warn("Marcus could not read the change.", error);
        return null;
      })
      : null;
    if (!head || find()?.head !== head) {
      return; // Merged, closed, or there is a newer version, which comes next.
    }
    const state = own.getState();
    own.setState({ ...state, requests: state.requests!.map((request) => request.number === number ? { ...request, read: head } : request) });
    game.send({ type: "pull-request/reviewed", number, mission: id ?? null, remarks });
  }

  /** One after the other, so that the answers arrive in order. A review that fails is only a message less. */
  let last = Promise.resolve();
  const inTurn = (read: () => Promise<void>) => {
    last = last.then(read).catch((error: unknown) => console.warn("Marcus could not read the change.", error));
  };
  const add = (deployed: Pick<GameEventOf<"site/deployed">, "commit" | "solved">) => inTurn(() => review(deployed));
  const addRequest = (number: number) => inTurn(() => readRequest(number));

  return {
    addRequest,

    start(): void {
      if (own.getState().refs) {
        for (const { number, head, read, status } of own.getState().requests ?? []) {
          if (status === "open" && read !== head) {
            addRequest(number); // A reload came before he was done.
          }
        }
        return;
      }
      game.listen((event) => {
        if (event.type === "site/deployed" && event.solved.length > 0) {
          add(event);
        }
      });
      // A reload can come between the test site and the review.
      const { today, missions, computer } = game.getState();
      const waiting = today.filter((id) => missions[id].status === "open" && missions[id].solved && !own.getState().reviewed?.includes(id));
      if (computer.deployed && waiting.length > 0) {
        add({ commit: computer.deployed, solved: waiting });
      }
    },
  };
}
