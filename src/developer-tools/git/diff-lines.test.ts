import { expect, test } from "vitest";
import { diffLines } from "./diff-lines.ts";

const file = (...lines: readonly (string | number)[]) => lines.map((line) => `${line}\n`).join("");
/** "4>4 text" for a line that stayed, "-4 text" and "+4 text" for the others. */
const written = (before: string, after: string) => diffLines(before, after).map((place) =>
  place.map(({ kind, text, old, now }) => kind === "same" ? `${old}>${now} ${text}` : kind === "deleted" ? `-${old} ${text}` : `+${now} ${text}`));

test("a changed line stands between the three lines above and below it", () => {
  expect(written(file(1, 2, 3, 4, 5, 6, 7, 8, 9), file(1, 2, 3, 4, "five", 6, 7, 8, 9)))
    .toEqual([["2>2 2", "3>3 3", "4>4 4", "-5 5", "+5 five", "6>6 6", "7>7 7", "8>8 8"]]);
});

test("places that are far from each other stay apart", () => {
  const lines = Array.from({ length: 20 }, (_, index) => index + 1);
  expect(written(file(...lines), file("zero", ...lines.slice(0, -1)))).toEqual([
    ["+1 zero", "1>2 1", "2>3 2", "3>4 3"], ["17>18 17", "18>19 18", "19>20 19", "-20 20"],
  ]);
});

test("a new file, a deleted one, and one that is the same", () => {
  expect(written("", file("a", "b"))).toEqual([["+1 a", "+2 b"]]);
  expect(written("a\nb", "")).toEqual([["-1 a", "-2 b"]]);
  expect(written(file("a"), file("a"))).toEqual([]);
});
