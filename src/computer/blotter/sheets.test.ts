import { expect, test } from "vitest";
import {
  addSheet, belongsTo, changedElsewhere, followDisk, isSaved, labelOf, LONGEST_SHEET, MOST_SHEETS, moveFiles, newSheets, openFile, openSheet, positionIn, type Sheets,
  suggestName, throwAway, titleOf, turnToEmptySheet, write,
} from "./sheets.ts";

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

const NOTES = "Documents/notes.txt";
const withFile = (text: string, fileText = text): Sheets => belongsTo(write(newSheets, text), NOTES, fileText);

test("a sheet with a file is called like the file, and is saved when both have the same text", () => {
  expect(labelOf(openSheet(withFile("Ask Gwen")))).toBe("notes.txt");
  expect(isSaved(openSheet(withFile("Ask Gwen")), { [NOTES]: "Ask Gwen" })).toBe(true);
  expect(isSaved(openSheet(withFile("Ask Gwen", "Ask")), { [NOTES]: "Ask" })).toBe(false);
  expect(isSaved(openSheet(withFile("Ask Gwen")), {})).toBe(false);
  expect(isSaved(openSheet(write(newSheets, "Ask Gwen")), {})).toBe(false);
});

test("a sheet shows what another program wrote, unless the player has changed it, too", () => {
  const files = { [NOTES]: "From Rash" };
  expect(openSheet(followDisk(withFile("Ask Gwen"), files))).toMatchObject({ text: "From Rash", file: { text: "From Rash" } });
  const mine = withFile("Ask Gwen and Sam", "Ask Gwen");
  expect(followDisk(mine, files)).toBe(mine);
  expect(changedElsewhere(openSheet(mine), files)).toBe("From Rash");
  expect(changedElsewhere(openSheet(mine), { [NOTES]: "Ask Gwen" })).toBeNull();
  expect(changedElsewhere(openSheet(mine), {})).toBeNull();
});

test("opening a file goes to its sheet, then to an empty one, and then to a new one", () => {
  const first = openFile(newSheets, NOTES, "Ask Gwen") as Sheets;
  expect(first).toMatchObject({ sheets: [{ id: 1, text: "Ask Gwen" }], open: 1 });
  const second = openFile(first, "a.txt", "A") as Sheets;
  expect(second).toMatchObject({ sheets: [{ id: 1 }, { id: 2, text: "A" }], open: 2 });
  expect(openFile(second, NOTES, "Ask Gwen")).toMatchObject({ open: 1 });
});

test("with a full desk, a file takes the place of a saved sheet, and never of an unsaved one", () => {
  let blotter = newSheets;
  for (let i = 0; i < MOST_SHEETS; i++) {
    blotter = write(addSheet(blotter), `Idea ${i}`);
  }
  blotter = write({ ...blotter, open: 1 }, "Idea");
  expect(openFile(blotter, NOTES, "x")).toContain("no room");
  expect(openFile({ ...belongsTo(blotter, "a.txt", "Idea"), open: 5 }, NOTES, "x")).toMatchObject({ open: 1 });
  expect(openFile(newSheets, NOTES, null)).toContain("compiled");
  expect(openFile(newSheets, NOTES, "x".repeat(LONGEST_SHEET + 1))).toContain("too long");
});

test("a new note takes an empty sheet if there is one, and never writes over another", () => {
  expect(turnToEmptySheet(newSheets)).toMatchObject({ open: 1, sheets: [{ id: 1 }] });
  const two = write(addSheet(newSheets), "Two");
  expect(turnToEmptySheet(two)).toEqual({ ...two, open: 1 });
  const full = write(write(addSheet(newSheets), "Two"), "Two");
  const written = write({ ...full, open: 1 }, "One");
  expect(openSheet(turnToEmptySheet(written) as Sheets)).toMatchObject({ text: "" });
  expect((turnToEmptySheet(written) as Sheets).sheets).toHaveLength(3);
  let desk = write(newSheets, "Idea");
  while (desk.sheets.length < MOST_SHEETS) {
    desk = write(addSheet(desk), "Idea");
  }
  expect(turnToEmptySheet(desk)).toContain(`only ${MOST_SHEETS} sheets`);
  expect(openSheet(turnToEmptySheet(withFile("")) as Sheets).file, "an empty file is not a new note").toBeUndefined();
});

test("a file has one sheet at most, and the sheet follows it to its new name", () => {
  const two = belongsTo(write(addSheet(withFile("One")), "Two"), NOTES, "Two");
  expect(two.sheets.map(({ file }) => file?.path)).toEqual([undefined, NOTES]);
  expect(moveFiles(two, "Documents", "Old").sheets[1]!.file!.path).toBe("Old/notes.txt");
  expect(moveFiles(two, "Doc", "Old")).toBe(two);
});

test("the first words of a sheet are a name for its file", () => {
  expect(suggestName("")).toBe("notes.txt");
  expect(suggestName("  Ask Gwen: which date?\nAnd Sam")).toBe("ask-gwen-which.txt");
  expect(suggestName("***")).toBe("notes.txt");
});
