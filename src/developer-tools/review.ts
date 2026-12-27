// Reads the change that solved a ticket, and finds what Marcus will ask about (PPL-7). The fix counts in any case (firm
// rule 3), so this only runs after Build Mule has found the ticket solved, and it changes no score.
//
//   the code when the ticket arrived ─┐
//   coworkers' commits since then ────┼─► the player's own lines ─► CodeReview.cs, and the rules for TypeScript below
//   the commit on the test site ──────┘

import { type CommitId, REVIEW_KINDS, type ReviewKind, type ReviewRemark, type SourceFiles } from "../shared/computer.ts";
import type { GameEventOf } from "../shared/events.ts";
import type { Mission } from "../shared/formats/mission.ts";
import type { MissionId } from "../shared/missions.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { CodeChange, CSharp } from "./csharp/client.ts";
import { newLines } from "./git/conflicts.ts";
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

/** Every remark about a change, the most important ones first. A ticket that came with a test needs no second one. */
export async function reviewChange(csharp: Pick<CSharp, "review">, change: CodeChange): Promise<readonly ReviewRemark[]> {
  const remarks = [...await csharp.review(change), ...readTypeScript(change)]
    .filter(({ kind }) => kind !== "no test" || !change.failingTests);
  return remarks.sort((one, other) => REVIEW_KINDS.indexOf(one.kind) - REVIEW_KINDS.indexOf(other.kind));
}

/** Names in the ticket that are also in the bank's database: customers and branches. */
export function namesIn({ ticket, seedSql }: Pick<Mission, "ticket" | "seedSql">): string[] {
  const names = `${ticket.subject}\n${ticket.body}`.match(/\b\p{Lu}\p{Ll}+(?: \p{Lu}\p{Ll}+)+/gu) ?? [];
  return [...new Set(names)].filter((name) => seedSql.includes(`'${name}'`));
}

/** The player's own lines: new since `before`, and not from one of the commits by coworkers, as [older files, newer files]. */
export function ownLines(before: SourceFiles, after: SourceFiles, byCoworkers: readonly (readonly [SourceFiles, SourceFiles])[]): CodeChange["lines"] {
  return Object.fromEntries(Object.entries(after).filter(([file, text]) => before[file] !== text).flatMap(([file, text]) => {
    const theirs = new Set(byCoworkers.flatMap(([older, newer]) => {
      const lines = (newer[file] ?? "").split("\n");
      return newLines(older[file] ?? "", newer[file] ?? "").map((line) => lines[line]!.trim());
    }));
    const lines = text.split("\n");
    const own = newLines(before[file] ?? "", text).filter((line) => !theirs.has(lines[line]!.trim()));
    return own.length > 0 ? [[file, own]] : [];
  }));
}

interface Options {
  readonly game: Game;
  readonly own: OwnData<DeveloperState>;
  readonly csharp: CSharp;
  readonly repository: Pick<BankRepository, "service" | "commitsSince">;
  whenReady(): Promise<void>;
}

export function createReviewer({ game, own, csharp, repository, whenReady }: Options) {
  /** The last commit on the server when the ticket arrived. Every push has a build, so the builds know it. */
  function commitBefore(id: MissionId): CommitId | undefined {
    const { builds, heard } = own.getState();
    const arrived = heard[id]?.["mission/started"];
    return arrived === undefined ? undefined : builds.findLast(({ startsAt }) => startsAt <= arrived)?.commit;
  }

  async function changeSince(older: CommitId, commit: CommitId, mission: Mission): Promise<CodeChange> {
    const { filesAt } = repository.service;
    const [before, after] = [await filesAt(older), await filesAt(commit)];
    const theirs = game.getState().today.flatMap((id) => game.missions[id]?.coworkerCommits.map(({ message }) => message.trim()) ?? []);
    const byCoworkers = await Promise.all((await repository.commitsSince(older, commit))
      .filter(({ message }) => theirs.includes(message))
      .map(async ({ commit: newer, parents: [parent] }) => [parent ? await filesAt(parent) : {}, await filesAt(newer)] as const));
    return { before, after, lines: ownLines(before, after, byCoworkers), names: namesIn(mission), failingTests: mission.failingTest?.file ?? "" };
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
    const remarks = await reviewChange(csharp, await changeSince(older, commit, mission));
    const state = own.getState();
    const again = state.reviewed?.includes(id) ?? false;
    if (!again) {
      own.setState({ ...state, reviewed: [...state.reviewed ?? [], id] });
    }
    game.send({ type: "code/reviewed", mission: id, remarks, again });
  }

  /** One after the other, so that the answers arrive in order. A review that fails is only a message less. */
  let last = Promise.resolve();
  function add(deployed: Pick<GameEventOf<"site/deployed">, "commit" | "solved">): void {
    last = last.then(() => review(deployed)).catch((error: unknown) => console.warn("Marcus could not read the change.", error));
  }

  return {
    start(): void {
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
