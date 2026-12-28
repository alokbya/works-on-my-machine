import { expect, test } from "vitest";
import { countTests, printedBy } from "./builds.ts";

test("the count says how many tests did not run", () => {
  const tests = [{ name: "DayTests.Adds", crash: null, output: "" }];
  expect(countTests({ tests })).toBe("1 passed, 0 failed");
  expect(countTests({ tests, skipped: 9 })).toBe("1 passed, 0 failed, 9 did not run");
});

test("what a test printed is shown line by line, and an empty line is visible", () => {
  expect(printedBy({ output: "" })).toBeNull();
  expect(printedBy({ output: "42\n" })).toBe("42");
  expect(printedBy({ output: "\n" })).toBe("(empty line)");
  expect(printedBy({ output: "  indented\n\n" })).toBe("  indented\n(empty line)");
});
