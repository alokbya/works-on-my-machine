// The sheets of paper in Blotter, the player's notepad. They are saved with the day, also without a file. A sheet that the
// player saved belongs to a file on the disk (PC-8), and other programs can change that file.

import { type DiskContents, isInside, nameOf } from "../../shared/disk.ts";

export interface Sheet {
  readonly id: number;
  readonly text: string;
  /** Where the sheet was saved or came from, and the text of the file at that moment. */
  readonly file?: { readonly path: string; readonly text: string };
}

export interface Sheets {
  readonly sheets: readonly Sheet[];
  /** The sheet on top. */
  readonly open: number;
  readonly wrap: boolean;
}

export const newSheets: Sheets = { sheets: [{ id: 1, text: "" }], open: 1, wrap: true };

/** For one sheet. The game saves the whole day after every change, so this has to end somewhere. */
export const LONGEST_SHEET = 50_000;
export const MOST_SHEETS = 8;

export const openSheet = ({ sheets, open }: Sheets) => sheets.find(({ id }) => id === open) ?? sheets[0]!;

/** A sheet is called like its first line with something on it. */
export function titleOf(text: string): string {
  const line = text.split("\n").find((next) => next.trim())?.trim() ?? "";
  return line.length > 24 ? `${line.slice(0, 23).trimEnd()}…` : line || "Empty sheet";
}

export const write = (blotter: Sheets, text: string): Sheets => {
  const { id } = openSheet(blotter);
  return { ...blotter, sheets: blotter.sheets.map((sheet) => sheet.id === id ? { ...sheet, text } : sheet) };
};

export function addSheet(blotter: Sheets): Sheets {
  if (blotter.sheets.length >= MOST_SHEETS) {
    return blotter;
  }
  const id = Math.max(...blotter.sheets.map((sheet) => sheet.id)) + 1;
  return { ...blotter, sheets: [...blotter.sheets, { id, text: "" }], open: id };
}

/** There is always one sheet left. The one next to it comes to the top. */
export function throwAway(blotter: Sheets, id: number): Sheets {
  const at = blotter.sheets.findIndex((sheet) => sheet.id === id);
  const sheets = blotter.sheets.filter((sheet) => sheet.id !== id);
  if (at < 0 || sheets.length === 0) {
    return at < 0 ? blotter : { ...newSheets, wrap: blotter.wrap };
  }
  return { ...blotter, sheets, open: blotter.open === id ? sheets[Math.min(at, sheets.length - 1)]!.id : blotter.open };
}

const changeSheets = (blotter: Sheets, change: (sheet: Sheet) => Sheet): Sheets => {
  const sheets = blotter.sheets.map(change);
  return sheets.every((sheet, index) => sheet === blotter.sheets[index]) ? blotter : { ...blotter, sheets };
};

export const labelOf = ({ text, file }: Sheet): string => file ? nameOf(file.path) : titleOf(text);

/** Whether closing the sheet loses nothing, because the file has the same text. */
export const isSaved = ({ text, file }: Sheet, files: DiskContents["files"]): boolean => file !== undefined && files[file.path] === text;

/** The player goes on writing, and meanwhile another program changed the file. */
export function changedElsewhere({ text, file }: Sheet, files: DiskContents["files"]): string | null {
  const now = file && files[file.path];
  return typeof now === "string" && now !== file!.text && now !== text ? now : null;
}

/** A sheet without changes of its own shows what is in the file now. */
export const followDisk = (blotter: Sheets, files: DiskContents["files"]): Sheets => changeSheets(blotter, (sheet) => {
  const now = sheet.file && files[sheet.file.path];
  return typeof now === "string" && now !== sheet.file!.text && (sheet.text === sheet.file!.text || sheet.text === now)
    ? { ...sheet, text: now, file: { path: sheet.file!.path, text: now } }
    : sheet;
});

/** The sheet on top now belongs to this file, whose text the player has seen. No other sheet does. */
export const belongsTo = (blotter: Sheets, path: string, fileText: string): Sheets => changeSheets(blotter, (sheet) => {
  if (sheet.id === openSheet(blotter).id) {
    return { ...sheet, file: { path, text: fileText } };
  }
  const { file, ...rest } = sheet;
  return file?.path === path ? rest : sheet;
});

/** Files gave a file or a folder another name. */
export const moveFiles = (blotter: Sheets, from: string, to: string): Sheets => changeSheets(blotter, (sheet) =>
  sheet.file && isInside(sheet.file.path, from) ? { ...sheet, file: { ...sheet.file, path: to + sheet.file.path.slice(from.length) } } : sheet);

/** Brings a file to the top: its own sheet, an empty one, a new one, or one that is saved. Or says why it cannot. */
export function openFile(blotter: Sheets, path: string, text: string | null): Sheets | string {
  if (text === null) {
    return `${nameOf(path)} is a compiled program. Nothing on this computer can read it.`;
  }
  if (text.length > LONGEST_SHEET) {
    return `${nameOf(path)} is too long for a sheet of paper.`;
  }
  const its = blotter.sheets.find(({ file }) => file?.path === path);
  if (its) {
    return { ...blotter, open: its.id };
  }
  const isEmpty = (sheet: Sheet) => !sheet.file && !sheet.text.trim();
  const free = isEmpty(openSheet(blotter)) ? openSheet(blotter) : blotter.sheets.length < MOST_SHEETS ? null
    : blotter.sheets.find((sheet) => isEmpty(sheet) || sheet.file?.text === sheet.text);
  if (free === undefined) {
    return `There is no room for ${nameOf(path)}. All ${MOST_SHEETS} sheets have something on them that is not saved.`;
  }
  const next = free ? { ...blotter, open: free.id } : addSheet(blotter);
  return belongsTo(write(next, text), path, text);
}

/** Brings an empty sheet to the top, and adds one if there is none. Or says why that is not possible. */
export function turnToEmptySheet(blotter: Sheets): Sheets | string {
  const isEmpty = (sheet: Sheet) => !sheet.file && !sheet.text.trim();
  const empty = isEmpty(openSheet(blotter)) ? openSheet(blotter) : blotter.sheets.find(isEmpty);
  if (empty) {
    return { ...blotter, open: empty.id };
  }
  return blotter.sheets.length < MOST_SHEETS ? addSheet(blotter) : `Blotter has only ${MOST_SHEETS} sheets, and all of them have something on them.`;
}

/** A name for the file of a sheet without one: its first words. */
export function suggestName(text: string): string {
  const words = titleOf(text).toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 3) ?? [];
  return text.trim() && words.length > 0 ? `${words.join("-")}.txt` : "notes.txt";
}

/** Where the cursor is, as every editor counts it: from 1. */
export function positionIn(text: string, cursor: number): { readonly line: number; readonly column: number } {
  const lines = text.slice(0, cursor).split("\n");
  return { line: lines.length, column: lines.at(-1)!.length + 1 };
}
