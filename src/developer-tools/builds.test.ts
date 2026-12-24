import { expect, test } from "vitest";
import { printedBy } from "./builds.ts";

test("what a test printed is shown line by line, and an empty line is visible", () => {
  expect(printedBy({ output: "" })).toBeNull();
  expect(printedBy({ output: "42\n" })).toBe("42");
  expect(printedBy({ output: "\n" })).toBe("(empty line)");
  expect(printedBy({ output: "  indented\n\n" })).toBe("  indented\n(empty line)");
});
