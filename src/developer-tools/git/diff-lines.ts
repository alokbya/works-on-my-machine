// How a file changed, line by line, for the page of a pull request (PC-11).

import { commonParts, linesOf } from "./conflicts.ts";

export interface DiffLine {
  readonly kind: "same" | "added" | "deleted";
  readonly text: string;
  /** The number of the line in the old and in the new file, counted from 1. */
  readonly old: number | null;
  readonly now: number | null;
}

const AROUND = 3;

/** The changed places of a file, each with a few lines above and below it. "all": the whole file is one place. */
export function diffLines(before: string, after: string, around: "all" | undefined = undefined): DiffLine[][] {
  const [old, now] = [linesOf(before), linesOf(after)];
  const lines: DiffLine[] = [];
  let [i, j] = [0, 0];
  for (const [nextOld, nextNow] of [...commonParts(old, now), [old.length, now.length] as const]) {
    while (i < nextOld) {
      lines.push({ kind: "deleted", text: old[i]!.replace(/\r?\n$/, ""), old: ++i, now: null });
    }
    while (j < nextNow) {
      lines.push({ kind: "added", text: now[j]!.replace(/\r?\n$/, ""), old: null, now: ++j });
    }
    if (i < old.length && j < now.length) {
      lines.push({ kind: "same", text: now[j]!.replace(/\r?\n$/, ""), old: ++i, now: ++j });
    }
  }
  if (around === "all") {
    return [lines];
  }
  const shown = new Set(lines.flatMap(({ kind }, at) => kind === "same" ? [] : Array.from({ length: 2 * AROUND + 1 }, (_, index) => at - AROUND + index)));
  const places: DiffLine[][] = [];
  lines.forEach((line, at) => {
    if (shown.has(at)) {
      (shown.has(at - 1) && places.at(-1) || places[places.push([]) - 1]!).push(line);
    }
  });
  return places;
}
