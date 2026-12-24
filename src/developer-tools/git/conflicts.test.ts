import { describe, expect, it } from "vitest";
import {
  applyDecisions, changedParts, type Conflict, currentDecisions, decide, findConflicts, hasMarks, linesBefore, textOf,
} from "./conflicts.ts";

const conflict = (ours: string, theirs: string) => `<<<<<<< master\n${ours}=======\n${theirs}>>>>>>> origin/master\n`;
const file = `interface Customer {\n  city: string;\n${conflict("  lastContacted: string;\n", "  branch: string;\n")}}\n\nconst columns = [\n${conflict("  \"City\", \"Last\",\n", "  \"City\", \"Branch\",\n")}];\n`;
const conflicts = (text: string) => findConflicts(text).filter((piece): piece is Conflict => typeof piece !== "string");

describe("conflicts in a file", () => {
  it("are found by Git's marks, and the rest of the file stays as it is", () => {
    expect(conflicts(file).map(({ ours, theirs }) => [ours, theirs])).toEqual([
      ["  lastContacted: string;\n", "  branch: string;\n"],
      ["  \"City\", \"Last\",\n", "  \"City\", \"Branch\",\n"],
    ]);
    expect(findConflicts(file).map((piece) => typeof piece === "string" ? piece : piece.marked).join("")).toBe(file);
    expect(findConflicts("nothing here\n")).toEqual(["nothing here\n"]);
  });

  it("can have an empty side, or stand at the end of a file without a last line break", () => {
    expect(conflicts(conflict("", "new\n"))).toMatchObject([{ ours: "", theirs: "new\n" }]);
    expect(conflicts("a\n<<<<<<< master\nb\n=======\nc\n>>>>>>> origin/master")).toMatchObject([{ ours: "b\n", theirs: "c\n" }]);
  });

  it("are gone from the file once each is decided, whatever the order", () => {
    const [first, second] = conflicts(file);
    const start = currentDecisions(file, undefined);
    const one = decide(start, 1, { kind: "own", text: "  \"City\", \"Last\", \"Branch\",\n" });
    expect(hasMarks(applyDecisions(one))).toBe(true);
    const both = decide(one, 0, { kind: "both", text: textOf("both", first!) });
    const text = applyDecisions(both);
    expect(hasMarks(text)).toBe(false);
    expect(text).toBe("interface Customer {\n  city: string;\n  lastContacted: string;\n  branch: string;\n}\n\nconst columns = [\n  \"City\", \"Last\", \"Branch\",\n];\n");
    expect(applyDecisions(decide(both, 1, { kind: "theirs", text: textOf("theirs", second!) }))).toContain("  \"City\", \"Branch\",\n]");
    expect(applyDecisions(decide(decide(both, 0, null), 1, null))).toBe(file);
  });

  it("start again from the file when the player changed it in the editor", () => {
    const decided = decide(currentDecisions(file, undefined), 0, { kind: "ours", text: textOf("ours", conflicts(file)[0]!) });
    const text = applyDecisions(decided);
    expect(currentDecisions(text, decided)).toBe(decided);
    const edited = `// by hand\n${text}`;
    expect(currentDecisions(edited, decided)).toEqual({ marked: edited, made: [null] });
  });

  it("know what stood there before: nothing, if both only added lines", () => {
    const base = "interface Customer {\n  city: string;\n}\n\nconst columns = [\n  \"City\",\n];\n";
    expect(linesBefore(findConflicts(file), base)).toEqual(["", "  \"City\",\n"]);
  });

  it("show which words each person changed", () => {
    expect(changedParts("SELECT id, name FROM", "SELECT id, name, branch FROM")).toEqual([
      { text: "SELECT id, name", changed: false }, { text: ", branch", changed: true }, { text: " FROM", changed: false },
    ]);
  });
});
