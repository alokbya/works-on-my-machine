import { expect, test } from "vitest";
import type { CSharpBuild, SourceFiles } from "../shared/computer.ts";
import type { Mission } from "../shared/formats/mission.ts";
import { testsLimit } from "./limit-test.ts";

const files: SourceFiles = { "Age.cs": "" };
const mission = { seedSql: "", limitTest: { limit: 65, step: 1, refused: "" } } as unknown as Mission;

/** `red`: which moves make a test fail, such as "code 1". `none`: where the code has no such limit. */
function check(red: readonly string[], { none = [], ticket = mission, outcome = "tests failed" }: { none?: readonly string[]; ticket?: Mission; outcome?: CSharpBuild["outcome"] } = {}) {
  return testsLimit({
    csharp: {
      moveLimit: async (_files, where, limit, step) => none.includes(where) ? null : { "Age.cs": `${where} ${step} from ${limit}` },
      build: async (moved) => ({ outcome: red.some((move) => moved["Age.cs"]!.startsWith(`${move} from 65`)) ? outcome : "passed" }) as CSharpBuild,
    },
    freshDatabase: async () => new Uint8Array(),
  }, files, ticket);
}

test("a test that notices a limit in both directions is enough, whether the code or the test moves", async () => {
  expect(await check(["code 1", "code -1"])).toBe(true);
  expect(await check(["tests 1", "tests -1"])).toBe(true);
  expect(await check(["tests 1", "tests -1"], { none: ["code"] })).toBe(true);
});

test("one direction is not enough, and neither is a number that is nowhere", async () => {
  expect(await check(["code 1", "tests 1"])).toBe(false);
  expect(await check(["code -1", "tests 1"])).toBe(false);
  expect(await check([])).toBe(false);
  expect(await check(["code 1", "code -1"], { none: ["code", "tests"] })).toBe(false);
});

test("a test that never ends has noticed too, but code that does not compile proves nothing", async () => {
  expect(await check(["code 1", "code -1"], { outcome: "stopped" })).toBe(true);
  expect(await check(["code 1", "code -1", "tests 1", "tests -1"], { outcome: "did not compile" })).toBe(false);
});

test("other tickets ask for no such test", async () => {
  expect(await check([], { ticket: { seedSql: "" } as Mission })).toBe(true);
});
