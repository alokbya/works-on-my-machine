// The sheets of paper in Blotter, the player's notepad. They are saved with the day.

export interface Sheets {
  readonly sheets: readonly { readonly id: number; readonly text: string }[];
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
  return { ...blotter, sheets: blotter.sheets.map((sheet) => sheet.id === id ? { id, text } : sheet) };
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

/** Where the cursor is, as every editor counts it: from 1. */
export function positionIn(text: string, cursor: number): { readonly line: number; readonly column: number } {
  const lines = text.slice(0, cursor).split("\n");
  return { line: lines.length, column: lines.at(-1)!.length + 1 };
}
