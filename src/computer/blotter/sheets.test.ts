import { expect, test } from "vitest";
import { addSheet, MOST_SHEETS, newSheets, openSheet, positionIn, throwAway, titleOf, write } from "./sheets.ts";

test("a sheet is called like its first line", () => {
  expect(titleOf("")).toBe("Empty sheet");
  expect(titleOf("\n   \n  Ask Gwen  \nabout the date")).toBe("Ask Gwen");
  expect(titleOf('rk "SELECT nickname, opened_on FROM accounts"')).toBe('rk "SELECT nickname, op…');
});

test("writing changes only the sheet on top", () => {
  const two = write(addSheet(write(newSheets, "One")), "Two");
  expect(two.sheets.map(({ text }) => text)).toEqual(["One", "Two"]);
  expect(write({ ...two, open: 1 }, "Three").sheets.map(({ text }) => text)).toEqual(["Three", "Two"]);
});

test("throwing a sheet away brings the next one to the top, and never leaves an empty desk", () => {
  const three = addSheet(addSheet(newSheets));
  expect(throwAway({ ...three, open: 2 }, 2)).toMatchObject({ sheets: [{ id: 1 }, { id: 3 }], open: 3 });
  expect(throwAway(three, 3).open).toBe(2);
  expect(throwAway(three, 1).open).toBe(3);
  expect(throwAway(three, 9)).toBe(three);
  expect(throwAway({ ...write(newSheets, "One"), wrap: false }, 1)).toEqual({ ...newSheets, wrap: false });
});

test("there is an end to the paper", () => {
  let blotter = newSheets;
  for (let i = 0; i < 20; i++) {
    blotter = addSheet(blotter);
  }
  expect(blotter.sheets).toHaveLength(MOST_SHEETS);
  expect(new Set(blotter.sheets.map(({ id }) => id)).size).toBe(MOST_SHEETS);
  expect(openSheet({ ...blotter, open: 99 }).id).toBe(1);
});

test("the cursor's line and column count from one", () => {
  expect(positionIn("", 0)).toEqual({ line: 1, column: 1 });
  expect(positionIn("one\ntwo", 3)).toEqual({ line: 1, column: 4 });
  expect(positionIn("one\ntwo", 4)).toEqual({ line: 2, column: 1 });
});
