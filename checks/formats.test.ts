import { describe, expect, it } from "vitest";
import { type AnswersFile, type ContentFiles, readMission, withHiddenTests } from "../src/shared/formats/mission.ts";
import { linksIn, readWebPage } from "../src/shared/formats/web-page.ts";
import { filesWithAnswer } from "./answers.ts";
import { readContent, readWebPages } from "./files.ts";
import { missionProblems } from "./mission-format.ts";
import { readPrototypeMissions } from "./prototype-missions.ts";
import { webPageProblems } from "./web-page-format.ts";

const content = readContent();

/** The example mission with one change in a JSON file. */
function changeExample<File>(name: string, change: (file: File) => void): ContentFiles {
  const path = `missions/example/${name}`;
  const file = JSON.parse(content[path]!) as File;
  change(file);
  return { ...content, [path]: JSON.stringify(file) };
}

describe("the mission format", () => {
  it("accepts the example, and missions 1 and 2 from the prototype", async () => {
    const prototype = await readPrototypeMissions();
    expect(missionProblems(content, "example")).toEqual([]);
    expect(missionProblems(prototype, "mission-1")).toEqual([]);
    expect(missionProblems(prototype, "mission-2")).toEqual([]);
  });

  it("starts mission 2 from the player's fixed mission 1", async () => {
    const files = filesWithAnswer(await readPrototypeMissions(), "mission-2", "original");
    expect(files["CustomerPage.cs"]).toContain('?? "Open"');
    expect(files["Statement.cs"]).toContain("<= monthEnd)");
  });

  it("puts the hidden tests in place of all tests that the player can edit", () => {
    const mission = readMission(content, "example");
    const files = withHiddenTests({ ...mission.startingFiles, "tests/Mine.cs": "" }, mission);
    expect(Object.keys(files)).toEqual(["Greeting.cs", "tests/HiddenGreetingTests.cs"]);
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
    ["a real brand", "Never mind", "Ask Google", "Google"],
    ["a duplicate without its original", "usefulness: helpful", "usefulness: duplicate", "duplicateOf"],
    ["a header without an end", /accepted: true[^]*?---/, "accepted: true", "every header"],
  ])("rejects %s", (_name, from, to, expected) => {
    expect(change(from, to)).toContain(expected);
  });

  it("rejects two pages with one address", () => {
    expect(webPageProblems({ a: pages[path]!, b: pages[path]! }, content).join("\n")).toContain("already uses");
  });
});
