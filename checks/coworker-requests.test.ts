import { describe, expect, it } from "vitest";
import { CONCERN_IDS, isRight, type Remark } from "../src/shared/coworker-requests.ts";
import { type CoworkerRequestFile, readCoworkerRequest } from "../src/shared/formats/coworker-request.ts";
import type { ContentFiles } from "../src/shared/formats/mission.ts";
import { coworkerRequestIds, coworkerRequestProblems } from "./coworker-request-format.ts";
import { readContent } from "./files.ts";

const content = readContent();
const ids = coworkerRequestIds(content);
const pathOf = (id: string, file: string) => `coworker-requests/${id}/${file}`;
const fileOf = (id: string) => JSON.parse(content[pathOf(id, "request.json")]!) as CoworkerRequestFile;
const [wrong, fine] = [true, false].map((hasMistake) => ids.find((id) => (fileOf(id).mistake !== undefined) === hasMistake)!) as [string, string];

/** What the check says after a change in one of them. */
const problemsAfter = (id: string, change: (file: any) => void, files: ContentFiles = {}) => {
  const file = fileOf(id);
  change(file);
  return coworkerRequestProblems({ ...content, [pathOf(id, "request.json")]: JSON.stringify(file), ...files }, id).join("\n");
};

describe("the format of coworkers' pull requests (PC-14)", () => {
  it("accepts all of them, and there are some for both programs", () => {
    expect(ids.flatMap((id) => coworkerRequestProblems(content, id))).toEqual([]);
    expect(new Set(ids.map((id) => fileOf(id).repository))).toEqual(new Set(["nightly-job", "loan-application"]));
  });

  it("wants either a mistake or a word about a change that is right", () => {
    expect(problemsAfter(fine, (file) => { delete file.fine; })).toContain("needs either mistake or fine");
    expect(problemsAfter(wrong, (file) => { file.fine = "Nice."; })).toContain("needs either mistake or fine");
    expect(problemsAfter(fine, () => {}, { [pathOf(fine, "correction/src/New.cs")]: "" })).toContain("belongs to a pull request with a mistake");
  });

  it("finds a place that is not in the code, or that is there twice", () => {
    expect(problemsAfter(wrong, (file) => { file.mistake.place.line = "nobody wrote this"; })).toContain("needs exactly one line with");
    expect(problemsAfter(wrong, (file) => { file.mistake.counts[0].from = "{"; })).toContain("needs exactly one line with");
    expect(problemsAfter(wrong, (file) => { const [first] = file.mistake.counts; [first.from, first.to] = [first.to, first.from]; })).toContain("from has to come before to");
  });

  it("finds files that nobody sees, that change nothing, or that do not belong there", () => {
    expect(problemsAfter(fine, () => {}, { [pathOf(fine, "before/src/Other.cs")]: "a" })).toContain("nobody ever sees it");
    expect(problemsAfter(fine, () => {}, { [pathOf(fine, "before/src/Other.cs")]: "a", [pathOf(fine, "change/src/Other.cs")]: "a" })).toContain("is the same as before");
    expect(problemsAfter(fine, () => {}, { [pathOf(fine, "notes.txt")]: "" })).toContain("does not belong here");
    expect(problemsAfter(fine, (file) => { file.number = 7; })).toContain("number");
  });
});

describe("what counts as finding a mistake", () => {
  /** Everything that the player can say about a pull request. */
  const everything = (id: string): Remark[] => Object.entries(readCoworkerRequest(content, id).after).flatMap(([file, text]) =>
    text.split("\n").flatMap((_, index) => CONCERN_IDS.map((concern) => ({ file, line: index + 1, concern }))));

  it("is more than one line, and never every line or every concern", () => {
    for (const id of ids) {
      const request = readCoworkerRequest(content, id);
      const all = everything(id);
      const right = all.filter((remark) => isRight(request, remark));
      if (!request.mistake) {
        expect(right, id).toEqual([]);
        continue;
      }
      expect(new Set(right.map(({ file, line }) => `${file} ${line}`)).size, id).toBeGreaterThan(3);
      expect(right.length, id).toBeLessThan(all.length / 3);
      expect(right, id).toContainEqual(expect.objectContaining({ file: request.mistake.file, line: request.mistake.line }));
    }
  });
});
