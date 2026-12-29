// Which lines are the player's own, what stands in TypeScript, and when a change is read. The C# rules are checked in a
// real browser, by checks/compiler/review.ts.

import { describe, expect, it, vi } from "vitest";
import { readFolder } from "../../checks/files.ts";
import type { CSharpBuild, ReviewRemark, SourceFiles } from "../shared/computer.ts";
import type { GameEvent } from "../shared/events.ts";
import { type Mission, readMission } from "../shared/formats/mission.ts";
import type { Game } from "../shared/parts.ts";
import type { CodeChange, TestedChange } from "./csharp/client.ts";
import { newLines } from "./git/conflicts.ts";
import type { PullRequest } from "./pull-requests.ts";
import { createReviewer, namesIn, ownLines, reviewChange, type ReviewTools, withCoworkers } from "./review.ts";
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
  expect(ownLines(withCoworkers(before, [[before, byGwen]]), after)).toEqual({ "List.tsx": [3], "New.cs": [1] });
  expect(ownLines(before, after)).toEqual({ "List.tsx": [2, 3], "New.cs": [0, 1] });
});

it("knows the customers and branches that a ticket names", () => {
  expect(namesIn(readMission(content, "mission-1"))).toEqual(["Walter Lindqvist", "Ruth Adeyemi"]);
  expect(namesIn(readMission(content, "mission-2"))).toEqual(["Priscilla Boone"]);
});

const mission = readMission(content, "mission-3") as Mission;
const NOTHING_TESTED: TestedChange = { tests: [], ownTests: [], notRun: [] };
const build = (outcome: CSharpBuild["outcome"], tests: CSharpBuild["tests"] = []): CSharpBuild => ({ outcome, tests, diagnostics: [], reason: null, milliseconds: 1 });
/** A compiler that finds nothing, apart from what a test says. */
const tools = (found: Partial<{ [Name in "review" | "testChange" | "build" | "solves"]: unknown }> = {}) => {
  const answer = (name: keyof typeof found, nothing: unknown) => vi.fn(async () => name in found ? found[name] : nothing);
  const csharp = { review: answer("review", []), testChange: answer("testChange", NOTHING_TESTED), build: answer("build", build("passed")) };
  return { csharp, solves: answer("solves", false), freshDatabase: async () => new Uint8Array() } as unknown as ReviewTools;
};

const NO_TEST: ReviewRemark = { kind: "no test", file: "a.cs", line: 1, name: "", other: "" };

async function read(line: string, before = ""): Promise<string[]> {
  const change: CodeChange = { before: { "a.tsx": before }, after: { "a.tsx": `${before}${line}` }, lines: { "a.tsx": [before.split("\n").length - 1] }, names: ["Walter Lindqvist"], failingTests: "" };
  return (await reviewChange(tools(), change, mission)).map(({ kind, name }) => name ? `${kind}: ${name}` : kind);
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

it("finds the player's notes, and leaves alone what was there before or is code", async () => {
  const files = ["notes.txt", "database/todo", "my.notes.TXT", "build.log", "README.md", ".gitignore", "src/new.ts", "src/new.sql", "web.config"];
  const change: CodeChange = { before: { "old.txt": "" }, after: { "old.txt": "x", ...Object.fromEntries(files.map((file) => [file, ""])) }, lines: {}, names: [], failingTests: "" };
  expect((await reviewChange(tools(), change, mission)).map(({ kind, name }) => `${kind}: ${name}`)).toEqual(["note: notes.txt", "note: todo", "note: my.notes.TXT", "note: build.log"]);
});

it("begins with what matters most, and asks for no test when the ticket came with one", async () => {
  const change: CodeChange = { before: {}, after: { "a.ts": "console.log(1);\nconst id: any = 1;" }, lines: { "a.ts": [0, 1] }, names: [], failingTests: "" };
  const kinds = async (more: Partial<CodeChange>) =>
    (await reviewChange(tools({ review: [NO_TEST] }), { ...change, ...more }, mission)).map(({ kind }) => kind);
  expect(await kinds({})).toEqual(["no test", "any", "debug output"]);
  expect(await kinds({ failingTests: "tests/a.cs" })).toEqual(["any", "debug output"]);
});

const crash = { exception: "AssertException", message: "Expected 1", stackTrace: "" };
const [passes, fails] = [{ name: "PageTests.Opens", crash: null, output: "" }, { name: "PageTests.Opens", crash, output: "" }];
const other = { name: "CrashTests.Closed", crash, output: "" };
const ownTest = { file: "tests/PageTests.cs", line: 3, name: "Opens" };
const unreached = { file: "src/Page.cs", line: 2, name: "Open" };

describe("the tests of a change", () => {
  const change: CodeChange = {
    before: { "src/Page.cs": "old", "src/Page.tsx": "old", "tests/PageTests.cs": "[Test] old", "tests/GoneTests.cs": "[Test]" },
    after: { "src/Page.cs": "new", "src/New.cs": "new", "src/Page.tsx": "new", "tests/PageTests.cs": "[Test] new", "tests/TestDatabase.cs": "new" },
    lines: {}, names: [], failingTests: "",
  };
  const tested = { ...NOTHING_TESTED, tests: [passes], ownTests: [ownTest] };

  it("runs them with the old C#, and with the player's tests and pages", async () => {
    const all = tools({ testChange: tested });
    await reviewChange(all, change, mission);
    const oldCode = { "src/Page.cs": "old", "src/Page.tsx": "new", "tests/PageTests.cs": "[Test] new", "tests/TestDatabase.cs": "new" };
    expect(vi.mocked(all.csharp.build).mock.calls[0]![0]).toEqual(oldCode);
    expect(all.solves).toHaveBeenCalledWith(oldCode, mission);
  });

  it.each<[label: string, answers: Parameters<typeof tools>[0], expected: string[]]>([
    ["one fails without the fix", { testChange: tested, build: build("tests failed", [fails]) }, []],
    ["all pass without the fix", { testChange: tested, build: build("passed", [passes]) }, ["passes anyway: Opens"]],
    ["the player's fails with the fix and without it", { testChange: { ...tested, tests: [fails] }, build: build("tests failed", [fails]) }, []],
    ["another ticket's fails with the fix and without it", { testChange: { ...tested, tests: [other] }, build: build("tests failed", [passes, other]) }, ["passes anyway: Opens"]],
    ["another ticket's fails, and none is the player's", { testChange: { ...tested, tests: [other], ownTests: [] }, build: build("tests failed", [other]) }, ["no test"]],
    ["all pass, and none is the player's", { testChange: { ...tested, ownTests: [] }, build: build("passed", [passes]) }, ["no test"]],
    ["they do not compile with the old code", { testChange: tested, build: build("did not compile") }, []],
    ["the old code never ends", { testChange: tested, build: build("stopped") }, []],
    ["the old C# solves the ticket too", { testChange: tested, solves: true }, []],
    ["they do not reach a line", { testChange: { ...tested, notRun: [unreached] }, build: build("tests failed", [fails]) }, ["not run: Open"]],
    ["they reach nothing and prove nothing", { testChange: { ...tested, notRun: [unreached] } }, ["passes anyway: Opens", "not run: Open"]],
    ["nobody calls the method that they do not reach", { review: [{ ...NO_TEST, ...unreached, kind: "unused" }], testChange: { ...tested, notRun: [unreached] }, solves: true }, ["unused: Open"]],
    ["the ticket's own test is gone", { review: [{ ...NO_TEST, kind: "test removed", name: "Old" }], testChange: tested }, ["test removed: Old"]],
  ])("%s", async (_label, answers, expected) => {
    expect((await reviewChange(tools(answers), change, mission)).map(({ kind, name }) => name ? `${kind}: ${name}` : kind)).toEqual(expected);
  });

  it("never misses a test while the one that came with the ticket still fails", async () => {
    const all = tools({ testChange: { ...tested, tests: [other], ownTests: [], notRun: [unreached] }, build: build("tests failed", [other]) });
    const found = await reviewChange(all, { ...change, failingTests: "tests/CrashTests.cs" }, mission);
    expect(found.map(({ kind }) => kind)).toEqual(["not run"]);
  });

  it("does not run them when there are none, or when no C# changed", async () => {
    const [without, onlyPage] = [tools({ review: [NO_TEST] }), tools()];
    await reviewChange(without, change, mission);
    await reviewChange(onlyPage, { ...change, after: { ...change.before, "src/Page.tsx": "new" } }, mission);
    expect(without.csharp.testChange).not.toHaveBeenCalled();
    expect(onlyPage.csharp.testChange).not.toHaveBeenCalled();
  });

  it("still asks about everything else when they cannot run", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const all = tools({ review: [{ ...NO_TEST, kind: "unused", name: "Open" }] });
    vi.mocked(all.csharp.testChange).mockRejectedValue(new Error("The compiler took too long."));
    expect((await reviewChange(all, change, mission)).map(({ kind }) => kind)).toEqual(["unused"]);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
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
  // A day from before pull requests (PC-11): Marcus reads what is on the test site.
  const { refs: _refs, requests: _requests, ...oldState } = newDeveloperState();
  let own: DeveloperState = {
    ...oldState, heard: { "mission-3": { "mission/started": 600 } }, builds: [build("morning", 0), build("coworkers", 700), build("mine", 800)], ...state,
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
    ...tools(), game, csharp: { ...tools().csharp, review }, whenReady: async () => {},
    own: { getState: () => own, setState: (next: DeveloperState) => { own = next; } } as never,
    repository: {
      git: async () => ({ log: async (commit: string) => infos.filter((info) => info.commit === commit), mergeBase: async (server: string) => server }) as never,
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
  expect(review.mock.calls[0]![0]).toMatchObject({ before: { "a.ts": "one\ntwo" }, lines: { "a.ts": [2] } });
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

describe("a pull request (PC-11)", () => {
  const request = (more: Partial<PullRequest> = {}): PullRequest =>
    ({ number: 1, branch: "b", title: "", text: "", author: "", openedAt: 0, head: "mine", status: "open", comments: [], ticket: "mission-3", ...more });
  const read = async (requests: readonly PullRequest[], server = "coworkers") => {
    const day = dayWithCommits({ refs: newDeveloperState().refs!, requests, branches: { master: "morning", origin: "morning", server } });
    await vi.waitFor(() => expect(day.sent).toHaveLength(1));
    return { before: day.review.mock.calls[0]?.[0].before["a.ts"], event: day.sent[0] };
  };

  it("is compared with the place where its branch left master", async () => {
    expect(await read([request()])).toEqual({ before: "one\ntwo", event: { type: "pull-request/reviewed", number: 1, mission: "mission-3", remarks: [console3] } });
  });

  it("is compared with the code before the first one, when it is the second for its ticket", async () => {
    const first = request({ status: "merged", merged: { commit: "mine", at: 0 } });
    expect(await read([first, request({ number: 2, head: "clean" })], "mine")).toMatchObject({ before: "one\ntwo" });
  });

  it("is approved without questions when it is for no ticket", async () => {
    expect((await read([request({ ticket: undefined } as never)])).event).toMatchObject({ mission: null });
  });
});
