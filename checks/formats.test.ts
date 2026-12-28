import { describe, expect, it } from "vitest";
import { type AnswersFile, type ContentFiles, type MissionFile, readMission, startingFiles, withHiddenTests } from "../src/shared/formats/mission.ts";
import { linksIn, readWebPage } from "../src/shared/formats/web-page.ts";
import { filesWithAnswer } from "./answers.ts";
import { BANK } from "./bank-files.ts";
import { findBrands } from "./content-text.ts";
import { readContent, readWebPages } from "./files.ts";
import { missionIds, missionProblems, sharedFileProblems } from "./mission-format.ts";
import { webPageProblems } from "./web-page-format.ts";

const content = readContent();

/** The example mission with one change in a JSON file. */
function changeExample<File>(name: string, change: (file: File) => void): ContentFiles {
  const path = `missions/example/${name}`;
  const file = JSON.parse(content[path]!) as File;
  change(file);
  return { ...content, [path]: JSON.stringify(file) };
}

/** Another hard mission, with one commit by Sam that replaces one file. */
function newMission(file: string, minutes: number, change: Partial<MissionFile> = {}): ContentFiles {
  const { failingTest: _, ...mission } = JSON.parse(content["missions/mission-1/mission.json"]!) as MissionFile;
  const answers = JSON.parse(content["missions/mission-1/answers.json"]!) as AnswersFile;
  return {
    ...content,
    "missions/new/mission.json": JSON.stringify({
      ...mission,
      difficulty: 3,
      coworkerCommits: [{ folder: "sam", author: "sam", message: "Tidy up", when: { after: "mission/started", minutes } }],
      ...change,
    }),
    "missions/new/answers.json": JSON.stringify({ ...answers, answers: answers.answers.filter(({ id }) => id === "original" || id === "fix") }),
    "missions/new/hidden-tests/HiddenTests.cs": "",
    [`missions/new/answers/fix/${BANK.layout}`]: "",
    [`missions/new/commits/sam/${file}`]: "",
  };
}

describe("the mission format", () => {
  it("accepts every mission", () => {
    expect(missionIds(content)).toEqual(expect.arrayContaining(["example", "mission-1"]));
    expect(missionIds(content).flatMap((id) => missionProblems(content, id))).toEqual([]);
  });

  it("puts only the mission's own problem into the bank's code", () => {
    const [first, second] = ["mission-1", "mission-2"].map((id) => filesWithAnswer(content, id, "original"));
    expect([first![BANK.accountRow]!.includes('?? "Open"'), first![BANK.statement]!.includes("<= monthEnd)")]).toEqual([false, false]);
    expect([second![BANK.accountRow]!.includes('?? "Open"'), second![BANK.statement]!.includes("<= monthEnd)")]).toEqual([true, true]);
  });

  it("lets missions of different difficulties meet on one day, because they share no file", () => {
    expect(sharedFileProblems(content)).toEqual([]);
    expect(sharedFileProblems(newMission(BANK.accountRow, 0))).toEqual([expect.stringContaining("mission-1 and new")]);
    expect(sharedFileProblems(newMission(BANK.accountRow, 0, { difficulty: 1 }))).toEqual([]); // Those two never meet.
  });

  it("gives the red build of the morning only to an easy mission", () => {
    const { failingTest } = JSON.parse(content["missions/mission-1/mission.json"]!) as MissionFile;
    const problems = (change: Partial<MissionFile>) => missionProblems(newMission("New.cs", 5, change), "new").join("\n");
    expect(problems({ difficulty: 1, failingTest })).toBe("");
    expect(problems({ difficulty: 2, failingTest })).toContain("only a mission of difficulty 1");
    expect(problems({ difficulty: 1, failingTest: { ...failingTest!, file: "Nothing.cs" } })).toContain("no file Nothing.cs");
  });

  it("wants an answer without the test for a new limit, but only if the ticket asks for that test", () => {
    const path = (id: string, file: string) => `missions/${id}/${file}`;
    const change = (id: string, file: string, edit: (json: any) => void) => {
      const json = JSON.parse(content[path(id, file)]!);
      edit(json);
      return missionProblems({ ...content, [path(id, file)]: JSON.stringify(json) }, id).join("\n");
    };
    const limitTest = { limit: 65, step: 1, refused: "There is no test for 65." };
    expect(change("example", "mission.json", (mission) => { mission.limitTest = limitTest; })).toContain('needs an answer of kind "untested"');
    expect(change("example", "answers.json", ({ answers }) => { answers.find(({ id }: { id: string }) => id === "fix").kind = "untested"; })).toContain('cannot have an answer of kind "untested"');
    expect(change("mission-7", "mission.json", (mission) => { mission.limitTest.step = 0; })).toContain("limitTest.step");
  });

  it("puts the hidden tests in place of all tests that the player can edit", () => {
    const mission = readMission(content, "example");
    const files = withHiddenTests({ ...startingFiles([mission]), "tests/Mine.cs": "" }, mission);
    expect(Object.keys(files)).toEqual(["Greeting.cs", "tests/HiddenGreetingTests.cs"]);
  });

  it("needs the answers that the web pages count on", () => {
    const path = "missions/mission-1/answers.json";
    const renamed = { ...content, [path]: content[path]!.replaceAll("pasted-na", "not-available") };
    expect(missionProblems(renamed, "mission-1").join("\n")).toContain('needs an answer "pasted-na"');
  });

  it("starts the bank's database from the tables in the bank's own code", () => {
    const { healthyFiles, seedSql } = readMission(content, "mission-1");
    expect(seedSql.startsWith(healthyFiles[BANK.schema]!)).toBe(true);
  });

  describe("a coworker's commit that changes an existing file", () => {
    const problems = (file: string, minutes: number) => missionProblems(newMission(file, minutes), "new").join("\n");

    it("is pushed when the mission starts, so that Git shows a conflict and nothing is lost", () => {
      expect(problems(BANK.statement, 0)).toBe("");
      expect(problems(BANK.statement, 5)).toContain("0 minutes after mission/started");
      expect(problems("New.cs", 5)).toBe("");
    });
  });

  const answer = (file: AnswersFile, id: string) => file.answers.find((other) => other.id === id)!;
  it.each<[string, ContentFiles, string]>([
    ["a field that does not exist", changeExample("mission.json", (file: Record<string, unknown>) => { file["hint"] = "x"; }), "hint"],
    ["a missing hint", changeExample("mission.json", (file: { hints: string[] }) => { file.hints.pop(); }), "hints"],
    ["two replies instead of three", changeExample("mission.json", (file: { messages: { replies: unknown[] }[] }) => { file.messages[0]!.replies.pop(); }), "messages.0.replies"],
    ["a real brand", changeExample("mission.json", (file: { title: string }) => { file.title = "Ask Stack Overflow"; }), "Stack Overflow"],
    ["an unknown placeholder", changeExample("mission.json", (file: { title: string }) => { file.title = "Hi {nmae}"; }), "{nmae}"],
    ["a wrong answer that passes", changeExample("answers.json", (file: AnswersFile) => { answer(file, "fix").kind = "wrong"; }), "passes everything"],
    ["a correct answer that fails", changeExample("answers.json", (file: AnswersFile) => { answer(file, "fix").hiddenTests!.outcome = "tests failed"; }), "must both pass"],
    ["a wrong answer that does not say how it fails", changeExample("answers.json", (file: AnswersFile) => { delete answer(file, "wrong-name").build.shows; }), '"shows"'],
    ["an answer without files", changeExample("answers.json", (file: AnswersFile) => { answer(file, "wrong-name").id = "other"; }), "answers/other"],
    ["broken JSON", { ...content, "missions/example/mission.json": "{" }, "not valid JSON"],
    ["a file in the wrong place", { ...content, "missions/example/notes.txt": "" }, "notes.txt"],
  ])("rejects %s", (_name, files, expected) => {
    expect(missionProblems(files, "example").join("\n")).toContain(expected);
  });
});

describe("the web page format", () => {
  const pages = readWebPages();
  const [path = ""] = Object.keys(pages);
  const change = (from: string | RegExp, to: string) => webPageProblems({ [path]: pages[path]!.replace(from, to) }, content).join("\n");

  it("accepts the example and reads its answers", () => {
    expect(webPageProblems(pages, content)).toEqual([]);
    const page = readWebPage(pages[path]!);
    expect(page.answers.map(({ votes, accepted, body }) => [votes, accepted, body.split("\n")[0]])).toEqual([
      [31, true, "Put the comma inside the quotes, before the space:"],
      [0, undefined, "Never mind, fixed it."],
    ]);
  });

  it("finds links, but not inside code", () => {
    expect(linksIn("[a](x.example) `[b](y.example)`\n```\n[c](z.example)\n```\n<https://real.com>")).toEqual(["x.example", "https://real.com"]);
  });

  it.each<[string, string | RegExp, string, string]>([
    ["a real address", "heapunderflow.example", "heapunderflow.com", "address"],
    ["a date after the story", "date: 2013-04-03", "date: 2016-01-01", "after the story"],
    ["an answer older than its question", "date: 2013-04-03", "date: 2012-01-01", "older than its page"],
    ["a link to a page that does not exist", "Never mind", "See [this](blog.example/gone)", "blog.example/gone"],
    ["a link to a real website", "Never mind", "See [this](https://real.com)", "https://real.com"],
    ["a mission answer that does not exist", "answer: fix", "answer: fixx", '"fixx"'],
    ["a mission that does not exist", "mission: example", "mission: mission-9", 'no mission "mission-9"'],
    ["an answer that nobody agreed on for a mission that is not written yet", "mission: example\n    answer: fix", "mission: mission-2\n    answer: fixed", 'mission-2 has no answer "fixed"'],
    ["a real brand", "Never mind", "Ask Google", "Google"],
    ["a duplicate without its original", "usefulness: helpful", "usefulness: duplicate", "duplicateOf"],
    ["a header without an end", /accepted: true[^]*?---/, "accepted: true", "every header"],
  ])("rejects %s", (_name, from, to, expected) => {
    expect(change(from, to)).toContain(expected);
  });

  it("accepts an agreed answer of a mission that is not written yet", () => {
    expect(change("mission: example\n    answer: fix", "mission: mission-2\n    answer: pasted-unrenamed")).toBe("");
  });

  it("rejects two pages with one address", () => {
    expect(webPageProblems({ a: pages[path]!, b: pages[path]! }, content).join("\n")).toContain("already uses");
  });
});

it("tells real brands from ordinary words", () => {
  expect(findBrands("Ask Google, or google it. The oracle saw an eclipse, and the windows went dark.")).toEqual(["Google", "google"]);
});
