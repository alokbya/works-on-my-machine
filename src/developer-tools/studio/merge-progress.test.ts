// Only a run of all tests says that a merge can be committed.

import { expect, test } from "vitest";
import type { CSharpBuild } from "../../shared/computer.ts";
import { type DeveloperState, fingerprint, passedCode, type StudioState } from "../state.ts";
import { mergeProgress } from "./merge-progress.ts";

const files = { "Money.cs": "class Money { }" };
const code = fingerprint(files);
const build = (outcome: CSharpBuild["outcome"], skipped?: number): CSharpBuild => ({ outcome, diagnostics: [], tests: [], ...skipped && { skipped }, reason: null, milliseconds: 1 });
const studio = (more: Partial<StudioState>) => ({ result: null, ...more }) as StudioState;
const after = (more: Partial<StudioState>) =>
  mergeProgress({ files, merge: { conflicts: ["Money.cs"] }, studio: studio(more) } as unknown as DeveloperState);
const result = (built: CSharpBuild, of = code) => ({ kind: "tests", at: 540, build: built, code: of }) as const;

test("one test that passes does not finish a merge", () => {
  expect(after({ result: result(build("passed", 11)), passed: null })).toMatchObject({ step: "test", failed: false });
  expect(after({ result: result(build("passed")), passed: code })).toMatchObject({ step: "commit", failed: false });
});

test("one test after a complete run takes nothing away, unless that test fails", () => {
  expect(after({ result: result(build("passed", 11)), passed: code })).toMatchObject({ step: "commit", failed: false });
  expect(after({ result: result(build("tests failed", 11)), passed: null })).toMatchObject({ step: "test", failed: true });
  expect(after({ result: result(build("passed")), passed: "older code" })).toMatchObject({ step: "test" });
});

test("a day from before a test could run alone still knows its last result", () => {
  expect(passedCode(studio({}))).toBeNull();
  expect(passedCode(studio({ result: result(build("passed")) }))).toBe(code);
  expect(passedCode(studio({ result: result(build("tests failed")) }))).toBeNull();
  expect(passedCode(studio({ result: result(build("passed", 3)) }))).toBeNull();
});
