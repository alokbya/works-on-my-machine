// The player's review of a coworker's pull request (PC-14): the remarks, and the hitch command of Rash.

import { describe, expect, it } from "vitest";
import { createGame } from "../core/game.ts";
import type { CoworkerRequest } from "../shared/coworker-requests.ts";
import type { GameEvent } from "../shared/events.ts";
import type { OwnData, Parts } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { createReviews, entriesOf } from "./coworker-requests.ts";
import { type DeveloperState, newDeveloperState } from "./state.ts";
import { createShell, type ShellTools } from "./terminal/shell.ts";

const answers = { "wrong result": "Right.", "crash": "No crash.", "twice": "Once.", "silent": "Loud.", "slow": "Fast.", "exposed": "Hidden." };
const small: CoworkerRequest = {
  id: "nightly-job-60", repository: "nightly-job", number: 60, author: "marcus", branch: "count", title: "Count", text: "It counts.",
  before: { "src/Count.cs": "one\ntwo\nthree\n" }, after: { "src/Count.cs": "one\n\nTWO\nthree\n", "src/New.cs": "new\n" }, answers,
  mistake: {
    counts: [{ concerns: ["crash"], file: "src/Count.cs", from: 3, to: 3 }], found: "Yes.", noticed: "Hm.", file: "src/Count.cs", line: 3,
    correction: "Count right", corrected: { "src/Count.cs": "one\n\n2\nthree\n", "src/New.cs": "new\n" },
  },
};
const other: CoworkerRequest = { ...small, id: "loan-application-61", repository: "loan-application", number: 61, author: "sam", title: "Sort", mistake: undefined, fine: "Fine." } as CoworkerRequest;

const part = (id: string, more: object = {}) => ({ id, stateVersion: 1, newState: () => null, ...more });
const parts = {
  story: part("story"), computer: part("computer"), office: part("office"), peopleAndTime: part("people-and-time"), inventedWeb: part("invented-web"),
  phoneGame: part("phone-game"), music: part("music"), reactPreview: part("react-preview", { createServices: () => ({}) }),
  developerTools: part("developer-tools", { newState: newDeveloperState, createServices: () => ({}) }),
} as unknown as Parts;

function openDay() {
  const game = createGame({ parts, coworkerRequests: { [small.id]: small, [other.id]: other }, toReview: [small.id, other.id] });
  const send = (...events: GameEvent[]) => events.forEach((event) => expect(game.send(event), JSON.stringify(event)).toBe(true));
  send({ type: "story/commute-finished" }, { type: "story/signature-created", name: "Alex", pronouns: THEY }, { type: "story/introduction-chosen", introduction: "modest" });
  const own = game.ownData("developer-tools") as OwnData<DeveloperState>;
  const reviews = createReviews({ game, own });
  const tools = { repository: {}, requests: { current: () => undefined }, reviews, whenReady: async () => {}, git: (command: () => Promise<unknown>) => command(), ticketNumber: () => null };
  const shell = createShell(game, tools as unknown as ShellTools, own.getState, (change) => own.setState({ ...own.getState(), ...change }));
  return {
    game, send, reviews,
    open: (...ids: readonly string[]) => ids.forEach((request) => send({ type: "coworker-request/opened", request })),
    review: () => game.getState().coworkerRequests![0]!.review,
    async run(line: string) {
      const { text, exitCode } = await shell.run(line);
      return `${text.replace(/\u001b\[\d*m/g, "")}[${exitCode}]`;
    },
  };
}

describe("the player's review", () => {
  it("has nothing to do on a day from an earlier version", async () => {
    const { game, run } = openDay();
    const { coworkerRequests: _, ...state } = game.getState();
    const older = createGame({ parts, coworkerRequests: { [small.id]: small }, save: { ...game.toSave(), state } });
    expect(createReviews({ game: older, own: older.ownData("developer-tools") as OwnData<DeveloperState> }).all()).toEqual([]);
    expect(await run("hitch list")).not.toContain("From the others");
  });

  it("knows only what has arrived, the newest one first", () => {
    const { reviews, open } = openDay();
    expect(reviews.all()).toEqual([]);
    open(small.id, other.id);
    expect(reviews.all().map(({ request }) => request.number)).toEqual([61, 60]);
    expect([reviews.find(60)?.request, reviews.find(60, "loan-application"), reviews.find(7)]).toEqual([small, undefined, undefined]);
  });

  it("keeps up to three remarks until the player sends them, all at once", () => {
    const { reviews, open, review } = openDay();
    open(small.id);
    const toReview = reviews.find(60)!;
    const at = (line: number) => ({ file: "src/Count.cs", line, concern: "crash" as const });
    expect(reviews.send(toReview, false)).toBe("There are no remarks yet.");
    expect([at(1), at(3), at(1), { ...at(1), concern: "slow" as const }, at(4)].map((remark) => reviews.mark(toReview, remark)))
      .toEqual([null, null, "You have said that already.", null, "3 remarks are enough for one review. Take one back first."]);
    reviews.takeBack(toReview, reviews.draftOf(small.id)[0]!);
    expect([reviews.mark(toReview, at(2)), reviews.mark(toReview, at(99)), reviews.mark(toReview, { ...at(1), file: "src/Other.cs" })])
      .toEqual(["There is nothing on that line.", "There is nothing on that line.", "src/Other.cs is not part of this change."]);
    expect(review()).toBeUndefined();
    expect(reviews.send(toReview, true)).toBeNull();
    expect(review()).toMatchObject({ approves: true, remarks: [at(3), { ...at(1), concern: "slow" }] });
    expect(reviews.draftOf(small.id)).toEqual([]);
    expect(reviews.mark(reviews.find(60)!, at(1))).toBe("You have reviewed nightly-job #60. One review is all it needs from you.");
  });

  it("is over as soon as somebody else has begun, and that is fine", () => {
    const { reviews, open, send } = openDay();
    open(small.id);
    send({ type: "coworker-request/commented", request: small.id, from: "sam", text: "Fine.", approves: true });
    expect(reviews.send(reviews.find(60)!, true)).toBe("Somebody else is reviewing nightly-job #60 by now, and that's fine.");
    send({ type: "coworker-request/merged", request: small.id });
    expect(reviews.send(reviews.find(60)!, true)).toBe("nightly-job #60 is merged. Somebody else was faster, and that's fine.");
  });

  it("stands above what the others say, in the order in which it happened", () => {
    const { reviews, open, send } = openDay();
    open(small.id);
    reviews.mark(reviews.find(60)!, { file: "src/Count.cs", line: 3, concern: "crash" });
    reviews.send(reviews.find(60)!, false);
    send(
      { type: "coworker-request/commented", request: small.id, from: "marcus", text: "Yes." }, { type: "coworker-request/corrected", request: small.id },
      { type: "coworker-request/commented", request: small.id, from: "sam", text: "Approved!", approves: true }, { type: "coworker-request/merged", request: small.id },
    );
    expect(entriesOf(reviews.find(60)!).map((entry) => entry.kind === "comment" ? `${entry.from}: ${entry.text}` : entry.kind))
      .toEqual(["player: This can crash.", "marcus: Yes.", "corrected", "sam: Approved!", "merged"]);
  });
});

describe("the hitch command for coworkers' pull requests", () => {
  it("lists them below the player's own, and shows one by its number, with or without its program", async () => {
    const { run, open } = openDay();
    expect(await run("hitch list")).toBe("There are no pull requests yet. A push to a branch opens one.\n[0]");
    open(small.id, other.id);
    expect(await run("hitch list")).toBe(
      "There are no pull requests yet. A push to a branch opens one.\n\nFrom the others:\n#61  open    loan-application  Sort (Sam Whitfield)\n#60  open    nightly-job       Count (Marcus Obi)\n[0]");
    const shown = await run("hitch show 60");
    expect(shown).toMatch(/^nightly-job #60: Count\ncount -> master, by Marcus Obi, Tue .+ \(open\)\nReviewers: Sam Whitfield, you\ngit\.thirdprairie\.example\/nightly-job\/pulls\/60\n\nIt counts\.\n\n {4}src\/Count\.cs {2}\+2 -1\n {4}src\/New\.cs {2}\+1 -0\n/);
    for (const name of ["'#60'", "'nightly-job#60'", "nightly-job/60"]) {
      expect(await run(`hitch show ${name}`), name).toBe(shown);
    }
    expect(await run("hitch show loan-application/60")).toContain("is not a number");
    expect(await run("hitch show 62")).toBe("hitch: There is no pull request #62.\n[1]");
  });

  it("shows the change with the numbers that a remark needs, and later the correction", async () => {
    const { run, open, send } = openDay();
    open(small.id);
    expect(await run("hitch diff 60")).toBe("src/Count.cs\n   1   one\n     - two\n   2 + \n   3 + TWO\n   4   three\n\nsrc/New.cs\n   1 + new\n[0]");
    send({ type: "coworker-request/corrected", request: small.id });
    expect(await run("hitch diff 60")).toContain("\nThe correction: Count right\n\nsrc/Count.cs\n   1   one\n   2   \n     - TWO\n   3 + 2\n   4   three\n");
  });

  it("takes remarks, takes one back, and sends them", async () => {
    const { run, open, review } = openDay();
    open(small.id);
    expect(await run("hitch comment 60")).toMatch(/^What can worry you about a line:\n\n {3}1 {2}This gives a wrong result for some values\.\n[^]+ {3}6 {2}.+\n\nSay it like this: hitch comment 60 Count\.cs:12 1\n\[0\]$/);
    expect(await run("hitch comment 60 count.cs:3 2")).toBe("Count.cs:3  This can crash.\n    TWO\n\n\"hitch review 60\" sends it. There is room for 2 more.\n[0]");
    expect(await run("hitch comment 60 src/New.cs:1 5")).toContain("New.cs:1  This gets slow with a lot of data.\n    new\n");
    expect(await run("hitch show 60")).toContain("\nNot sent yet:\n    Count.cs:3  This can crash.\n    New.cs:1  This gets slow with a lot of data.\n");
    expect(await run("hitch comment 60 undo")).toBe("Taken back: New.cs:1  This gets slow with a lot of data.\n[0]");
    expect(await run("hitch review 60")).toBe("Sent 1 remark about nightly-job #60.\n\"hitch show 60\" shows what the others say.\n[0]");
    expect(review()).toMatchObject({ approves: false, remarks: [{ file: "src/Count.cs", line: 3, concern: "crash" }] });
    expect(await run("hitch approve 60")).toContain("You have reviewed nightly-job #60.");
    expect(await run("hitch show 60")).toMatch(/\nAlex, Tue .+\n {4}Count\.cs, line 3: TWO\n\n {4}This can crash\.\n/);
  });

  it("approves, and says what is wrong", async () => {
    const { run, open, review } = openDay();
    open(small.id);
    expect(await run("hitch review 60")).toBe("hitch: There are no remarks yet.\n[1]");
    expect(await run("hitch comment 60 undo")).toBe("hitch: There are no remarks yet.\n[1]");
    expect(await run("hitch comment 60 Other.cs:3 2")).toBe("hitch: Other.cs is not part of this change. \"hitch show 60\" has the files.\n[1]");
    expect(await run("hitch comment 60 3 2")).toBe("hitch: Which line? Write it like this: hitch comment 60 Count.cs:12 1\n[1]");
    expect(await run("hitch comment 60 Count.cs:3 9")).toContain("hitch: '9' is none of these:");
    expect(await run("hitch comment 60 Count.cs:99 1")).toBe("hitch: There is nothing on that line.\n[1]");
    for (const command of ["merge", "close", "reply"]) {
      expect(await run(`hitch ${command} 60`), command).toBe("hitch: nightly-job #60 belongs to Marcus Obi, who merges it after an approval. \"hitch show 60\" has what you can do.\n[1]");
    }
    expect(await run("hitch approve")).toContain("You cannot approve your own pull request.");
    expect(await run("hitch review")).toBe("hitch: Which one? \"hitch list\" has the pull requests of the others.\n[1]");
    expect(await run("hitch approve 77")).toBe("hitch: The others have no pull request 77. \"hitch list\" has them.\n[1]");
    expect(await run("hitch approve 60")).toBe("You approved nightly-job #60.\n\"hitch show 60\" shows what the others say.\n[0]");
    expect(review()).toMatchObject({ approves: true, remarks: [] });
  });
});
