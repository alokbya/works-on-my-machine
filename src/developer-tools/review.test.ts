// Which lines are the player's own, what stands in TypeScript, and when a change is read. The C# rules are checked in a
// real browser, by checks/compiler/review.ts.

import { expect, it, vi } from "vitest";
import { readFolder } from "../../checks/files.ts";
import type { ReviewRemark, SourceFiles } from "../shared/computer.ts";
import type { GameEvent } from "../shared/events.ts";
import { type Mission, readMission } from "../shared/formats/mission.ts";
import type { Game } from "../shared/parts.ts";
import type { CodeChange, CSharp } from "./csharp/client.ts";
import { newLines } from "./git/conflicts.ts";
import { createReviewer, namesIn, ownLines, reviewChange } from "./review.ts";
import { type DeveloperState, type MuleBuild, newDeveloperState } from "./state.ts";

const content = readFolder("content");

it("finds new lines, and none that only moved to the right", () => {
  expect(newLines("a\nb\nc", "a\n  b\nnew\n\nc\n")).toEqual([2]);
  expect(newLines("", "a\nb")).toEqual([0, 1]);
  expect(newLines("a\nb", "b")).toEqual([]);
});

it("leaves out what coworkers wrote, also in a file that both changed", () => {
  const before = { "List.tsx": "head\nrow\nend", "Other.cs": "a" };
  const byGwen = { ...before, "List.tsx": "head\nrow\nbranch\nend", "New.cs": "x" };
  const after = { "List.tsx": "head\nrow\nbranch\nmine\nend", "New.cs": "x\ny", "Other.cs": "a" };
  expect(ownLines(before, after, [[before, byGwen]])).toEqual({ "List.tsx": [3], "New.cs": [1] });
  expect(ownLines(before, after, [])).toEqual({ "List.tsx": [2, 3], "New.cs": [0, 1] });
});

it("knows the customers and branches that a ticket names", () => {
  expect(namesIn(readMission(content, "mission-1"))).toEqual(["Walter Lindqvist", "Ruth Adeyemi"]);
  expect(namesIn(readMission(content, "mission-2"))).toEqual(["Priscilla Boone"]);
});

const NO_TEST: ReviewRemark = { kind: "no test", file: "a.cs", line: 1, name: "", other: "" };

async function read(line: string, before = ""): Promise<string[]> {
  const change: CodeChange = { before: { "a.tsx": before }, after: { "a.tsx": `${before}${line}` }, lines: { "a.tsx": [before.split("\n").length - 1] }, names: ["Walter Lindqvist"], failingTests: "" };
  return (await reviewChange({ review: async () => [] }, change)).map(({ kind, name }) => name ? `${kind}: ${name}` : kind);
}

it.each([
  ['{customer.id === 2 ? "Never" : day}', ["fixed value: id === 2"]],
  ['if (customer.name === "Walter Lindqvist") {', ["fixed value: Walter Lindqvist"]],
  ['const day = "2015-10-28";', ["fixed value: 2015-10-28"]],
  ["const day = customer.day.slice(0, 10); // 2015-10-28", []],
  ["<td>{customer.day ?? \"Never\"}</td>", []],
  ["// const day = customer.day;", ["commented out"]],
  ["{/* <td>{customer.day}</td> */}", ["commented out"]],
  ["// Walter Lindqvist has a date, and others have none.", []],
  ["console.log(customers);", ["debug output: console.log"]],
  ["{customers.map((customer: any) => (", ["any: any"]],
  ["const customers = data as any[];", ["any: any"]],
  ["// @ts-ignore", ["any: @ts-ignore"]],
  ["const company: string = anything;", []],
  ['const link = "http://test.thirdprairie.example/customers";', []],
])("reads the line %s", async (line, expected) => {
  expect(await read(line)).toEqual(expected);
});

it("does not mind a value that the file already had", async () => {
  expect(await read('const end = "2015-10-28";', 'const start = "2015-10-28";\n')).toEqual([]);
});

it("begins with what matters most, and asks for no test when the ticket came with one", async () => {
  const change: CodeChange = { before: {}, after: { "a.ts": "console.log(1);\nconst id: any = 1;" }, lines: { "a.ts": [0, 1] }, names: [], failingTests: "" };
  const kinds = async (more: Partial<CodeChange>) =>
    (await reviewChange({ review: async () => [NO_TEST] }, { ...change, ...more })).map(({ kind }) => kind);
  expect(await kinds({})).toEqual(["no test", "any", "debug output"]);
  expect(await kinds({ failingTests: "tests/a.cs" })).toEqual(["any", "debug output"]);
});

/** Three commits: the morning, a coworker's, and the player's. */
function dayWithCommits(state: Partial<DeveloperState> = {}, status = "open") {
  const commits: Record<string, SourceFiles> = {
    morning: { "a.ts": "one" }, coworkers: { "a.ts": "one\ntwo" }, mine: { "a.ts": "one\ntwo\nconsole.log(3)" }, clean: { "a.ts": "one\ntwo\nthree" },
  };
  const [coworkerCommit] = readMission(content, "mission-3").coworkerCommits;
  const infos = [["clean", "Tidy up"], ["mine", "Fix it"], ["coworkers", coworkerCommit!.message], ["morning", "Before"]]
    .map(([commit, message], index, all) => ({ commit: commit!, parents: [all[index + 1]?.[0] ?? ""], message: message!, author: {} as never }));
  const build = (commit: string, startsAt: number) => ({ commit, startsAt }) as MuleBuild;
  let own: DeveloperState = {
    ...newDeveloperState(), heard: { "mission-3": { "mission/started": 600 } }, builds: [build("morning", 0), build("coworkers", 700), build("mine", 800)], ...state,
  };
  const sent: GameEvent[] = [];
  let listener: (event: GameEvent) => void = () => {};
  const game = {
    getState: () => ({ today: ["mission-3"], missions: { "mission-3": { status, solved: true } }, computer: { deployed: "mine" } }),
    missions: { "mission-3": readMission(content, "mission-3") as Mission },
    listen: (action: typeof listener) => { listener = action; },
    send: (event: GameEvent) => sent.push(event),
  } as unknown as Game;
  const review = vi.fn(async (_change: CodeChange): Promise<readonly ReviewRemark[]> => []);
  createReviewer({
    game, csharp: { review } as unknown as CSharp, whenReady: async () => {},
    own: { getState: () => own, setState: (next: DeveloperState) => { own = next; } } as never,
    repository: {
      service: { workingFiles: async () => ({}), filesAt: async (commit) => commits[commit]! },
      commitsSince: async (older, commit) => infos.slice(infos.findIndex((info) => info.commit === commit), infos.findIndex((info) => info.commit === older)),
    },
  }).start();
  return { sent, review, state: () => own, deploy: (commit: string, solved: ["mission-3"] | [] = ["mission-3"]) => listener({ type: "site/deployed", commit, solved }) };
}
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
const console3 = { kind: "debug output", file: "a.ts", line: 3, name: "console.log", other: "" };

it("reads a solved ticket after a reload, against the code from before the ticket, and later pushes again", async () => {
  const { sent, review, state, deploy } = dayWithCommits();
  await settled();
  expect(sent).toEqual([{ type: "code/reviewed", mission: "mission-3", remarks: [console3], again: false }]);
  expect(review.mock.calls[0]![0]).toMatchObject({ before: { "a.ts": "one" }, lines: { "a.ts": [2] } });
  expect(state().reviewed).toEqual(["mission-3"]);
  deploy("clean");
  await settled();
  expect(sent[1]).toEqual({ type: "code/reviewed", mission: "mission-3", remarks: [], again: true });
  deploy("clean", []);
  await settled();
  expect(sent).toHaveLength(2);
});

it("does not read a ticket that was closed before the game could do this", async () => {
  const { sent, deploy } = dayWithCommits({}, "closed");
  deploy("mine");
  await settled();
  expect(sent).toEqual([]);
});
