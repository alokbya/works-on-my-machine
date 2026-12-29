// What missions 2 and 3 promise, as far as it can be checked without a browser: the merge conflict with Sam, and the
// messages that arrive during the day. checks/missions.ts plays both missions in Chrome.

import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createGame } from "../src/core/game.ts";
import { createGitObjects } from "../src/developer-tools/git/objects.ts";
import { runDay } from "../src/people-and-time/day.ts";
import { newPeopleState, type PeopleState } from "../src/people-and-time/state.ts";
import { check } from "../src/react-preview/compiler/check.ts";
import type { SourceFiles } from "../src/shared/computer.ts";
import { readMission } from "../src/shared/formats/mission.ts";
import { MISSION_IDS, type MissionId } from "../src/shared/missions.ts";
import type { OwnData, Parts } from "../src/shared/parts.ts";
import { type PersonId, THEY } from "../src/shared/people.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../src/shared/time.ts";
import { filesOfAnswer, filesWithAnswer, readAnswers, SOLUTION } from "./answers.ts";
import { BANK } from "./bank-files.ts";
import { readCoworkerRequests } from "./coworker-request-format.ts";
import { readContent } from "./files.ts";

const content = readContent();
const missions = Object.fromEntries(MISSION_IDS.map((id) => [id, readMission(content, id)])) as Record<MissionId, ReturnType<typeof readMission>>;

// The merge conflict of mission 3

const LIST = BANK.customerList;
const author = { name: "Alex", email: "alex@thirdprairie.example", timestamp: 1447776000, timezoneOffset: 360 };
const sams = missions["mission-3"].coworkerCommits[0]!.files;
const before = filesWithAnswer(content, "mission-2", "fix");
/** An answer as the player had it before the pull: without Sam's three lines. */
const beforeThePull = (id: string): SourceFiles => {
  const files = filesWithAnswer(content, "mission-3", id);
  return { ...files, [LIST]: files[LIST]!.split("\n").filter((line) => !/^ *(branch: string;|<th>Branch<\/th>|<td>\{customer\.branch\}<\/td>)$/.test(line)).join("\n") };
};
const columns = (list: string) => ({
  headings: [...list.matchAll(/<th>(.+?)<\/th>/g)].map(([, name]) => name),
  cells: [...list.matchAll(/^ *<td>(.+)<\/td>$/gm)].map(([, cell]) => cell),
});

async function pull(ours: SourceFiles) {
  const files = new Map<string, Uint8Array>();
  const git = createGitObjects({
    names: () => [...files.keys()],
    read: (name) => files.get(name),
    write: (name, bytes) => void files.set(name, bytes),
    remove: (name) => void files.delete(name),
  });
  const base = await git.commit(before, [], "Base", author);
  const mine = await git.commit(ours, [base], "Mine", author);
  const theirs = await git.commit({ ...before, ...sams }, [base], "Sam's", author);
  return git.merge(mine, theirs, author);
}

it("changes only the customer list in Sam's commit, and only adds lines to it", () => {
  expect(Object.keys(sams)).toEqual([LIST]);
  const old = before[LIST]!.split("\n");
  const added = sams[LIST]!.split("\n").filter((line) => !old.includes(line));
  expect(added.map((line) => line.trim())).toEqual(["branch: string;", "<th>Branch</th>", "<td>{customer.branch}</td>"]);
});

it.each(readAnswers(content, "mission-3").answers.filter(({ kind }) => kind === "correct").map(({ id }) => id))(
  "keeps both columns when the player only deletes the conflict markers: %s",
  async (id) => {
    const result = await pull(beforeThePull(id));
    const atTheStart = id === "fix-in-the-query"; // The column is in another place than Sam's, so Git needs no help.
    expect(result.kind === "conflicts" ? result.conflicts : []).toEqual(atTheStart ? [] : [LIST]);
    const list = result.files[LIST]!;
    expect(list.split("\n").filter((line) => line.startsWith("<<<<<<<")).length).toBe(atTheStart ? 0 : 3);

    const merged = { ...result.files, [LIST]: list.split("\n").filter((line) => !/^(<{7} |={7}$|>{7} )/.test(line)).join("\n") };
    expect(check(merged)).toEqual([]);
    const { headings, cells } = columns(merged[LIST]!);
    expect(headings.indexOf("Branch")).toBeGreaterThan(0);
    expect(cells[headings.indexOf("Branch")]).toBe("{customer.branch}");
    expect(cells[headings.indexOf("Last contacted")]).toMatch(/customer\.(lastContacted|contacted)/);
    if (id === "fix") {
      expect(merged).toEqual(filesWithAnswer(content, "mission-3", "fix"));
    }
  },
);

// The reference solutions

it("explains every solution in docs/solutions.md with lines that are really in it", () => {
  const sections = readFileSync("docs/solutions.md", "utf8").split(/^## /m).slice(1);
  expect(sections.length).toBe(MISSION_IDS.length + 1); // The last one is about the coworkers' pull requests.
  for (const [index, id] of MISSION_IDS.entries()) {
    const section = sections[index]!;
    const { subject, number } = missions[id].ticket;
    expect(section.split("\n")[0]).toBe(`Mission ${index + 1}: ${subject} (${number})`);
    const code = Object.values(filesOfAnswer(content, id, SOLUTION)).join("\n");
    const known = code.split("\n").map((line) => line.trim()).flatMap((line) => [line, line.replace(/";$/, "")]); // A query ends in C#.
    const shown = [...section.matchAll(/```\w+\n([^]*?)```/g)].flatMap(([, block]) => block!.trim().split("\n").map((line) => line.trim()));
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.filter((line) => !known.includes(line))).toEqual([]);
    const tests = [...section.matchAll(/^- `(\w+)`/gm)].map(([, name]) => name!);
    expect(tests.filter((name) => !code.includes(`public void ${name}()`))).toEqual([]);
  }
});

it("says the truth about every pull request of a coworker in docs/solutions.md, and only inside a fold", () => {
  const [, ...sections] = readFileSync("docs/solutions.md", "utf8").split("## Coworkers' pull requests\n")[1]!.split(/^### /m);
  const requests = readCoworkerRequests(content);
  expect(sections.length).toBe(Object.keys(requests).length);
  for (const section of sections) {
    const [, repository, number, title] = /^(\S+) #(\d+): (.+)\n/.exec(section)!;
    const request = requests[`${repository}-${number}`]!;
    expect(request.title).toBe(title);
    const [open, folded] = section.split("<details>") as [string, string];
    expect(open.trim()).toBe(section.split("\n")[0]);
    expect(folded).toContain(request.mistake ? "**There is a mistake.**" : "**There is no mistake.**");
    const known = Object.values(request.mistake?.corrected ?? request.after).join("\n").split("\n").map((line) => line.trim());
    const shown = [...folded.matchAll(/```\w+\n([^]*?)```/g)].flatMap(([, block]) => block!.trim().split("\n").map((line) => line.trim()));
    expect(shown.filter((line) => !known.includes(line))).toEqual([]);
  }
});

// The messages

interface Message {
  readonly from: PersonId;
  readonly text: string;
}

/** A day in which the player needs about two hours for each mission, and answers every message at once. */
function heardDuringTheDay(seed: number): Message[] {
  const part = (id: string, more: object = {}) => ({ id, stateVersion: 1, newState: () => null, ...more });
  const parts = {
    story: part("story"), computer: part("computer"), office: part("office"), inventedWeb: part("invented-web"), phoneGame: part("phone-game"), music: part("music"),
    developerTools: part("developer-tools", { createServices: () => ({}) }),
    reactPreview: part("react-preview", { createServices: () => ({}) }),
    peopleAndTime: part("people-and-time", { newState: () => ({ ...newPeopleState(), seed }), start: runDay }),
  } as unknown as Parts;
  const game = createGame({ parts, missions });
  const heard: Message[] = [];
  game.listen((event) => {
    if (event.type === "chat/message-received") {
      heard.push({ from: event.from, text: event.text });
    }
  });
  const pass = (minutes: number) => {
    for (let step = 0; step < minutes * 4; step++) {
      game.advance(REAL_MS_PER_STORY_MINUTE / 4);
      const chat = (game.ownData("people-and-time") as OwnData<PeopleState>).getState().messages;
      for (const { id, replies } of chat.filter((message) => message.replies.length > 0)) {
        game.send({ type: "chat/replied", id, reply: replies[1]!.text });
      }
    }
  };
  game.send({ type: "story/commute-finished" });
  game.send({ type: "story/signature-created", name: "Alex", pronouns: THEY });
  game.send({ type: "story/introduction-chosen", introduction: "confident" });
  game.send({ type: "player/moved-to", place: "desk" });
  for (const [index, mission] of MISSION_IDS.entries()) {
    game.send({ type: "mission/started", mission });
    pass(10);
    game.send({ type: "mission/problem-seen", mission });
    pass(100);
    game.send({ type: "code/committed", commit: "c" });
    game.send({ type: "code/pushed", commit: "c" });
    pass(15);
    game.send({ type: "site/deployed", commit: "c", solved: MISSION_IDS.slice(0, index + 1) });
    game.send({ type: "mission/ticket-closed", mission });
  }
  expect(game.getState().people.visitor).toBeNull();
  return heard;
}

it("brings every message of missions 2 and 3 to a player who needs two hours for each", () => {
  for (const seed of [1, 2, 3]) {
    const heard = heardDuringTheDay(seed);
    for (const id of ["mission-2", "mission-3"] as const) {
      const expected = missions[id].messages.map(({ from, text }) => ({ from, text }));
      expect(heard).toEqual(expect.arrayContaining(expected));
    }
  }
});

it("has two check-ins, a few real clues, and enough help from Marcus in each mission", () => {
  for (const id of ["mission-2", "mission-3"] as const) {
    const { messages, clues } = missions[id];
    expect(messages.filter(({ from, replies }) => from === "diane" && replies.length === 3)).toHaveLength(2);
    expect(messages.filter(({ clue }) => clue)).toHaveLength(2);
    expect(clues.length).toBeGreaterThanOrEqual(3);
  }
});
