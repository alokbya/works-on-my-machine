// The places in a file that two people changed: finds them by Git's marks, and puts the player's decisions in their place.
// Nothing here knows about the screen. The marks stay in the player's file until a decision replaces them, so editing
// them by hand always works too.
//
//   <<<<<<< master
//   what the player wrote
//   =======
//   what the coworker wrote
//   >>>>>>> origin/master

const CONFLICT = /^<{7} .*\n([^]*?)^={7}\n([^]*?)^>{7} .*(?:\n|$)/gm;
const MARK = /^(?:<{7} |={7}$|>{7} )/m;

export interface Conflict {
  /** The lines as Git left them, with its marks. */
  readonly marked: string;
  readonly ours: string;
  readonly theirs: string;
}

/** Text that is settled, or a conflict. */
export type Piece = string | Conflict;

export interface Decision {
  readonly kind: "ours" | "theirs" | "both" | "own";
  readonly text: string;
}

/** What the player decided in one file. The next reload needs it, to show the choices and to let the player change them. */
export interface Decisions {
  /** The file with all the marks that these decisions are about. */
  readonly marked: string;
  /** One for each conflict in `marked`. Null: not decided yet. */
  readonly made: readonly (Decision | null)[];
}

export const hasMarks = (text: string): boolean => MARK.test(text);

/** The file from top to bottom. Settled text and conflicts take turns, and the first and last piece are always text. */
export function findConflicts(text: string): Piece[] {
  const pieces: Piece[] = [];
  let end = 0;
  for (const { 0: marked, 1: ours = "", 2: theirs = "", index } of text.matchAll(CONFLICT)) {
    pieces.push(text.slice(end, index), { marked, ours, theirs });
    end = index + marked.length;
  }
  return [...pieces, text.slice(end)];
}

const isConflict = (piece: Piece): piece is Conflict => typeof piece !== "string";

/** The whole file, with each decision in the place of its conflict. */
export function applyDecisions({ marked, made }: Decisions): string {
  let next = 0;
  return findConflicts(marked).map((piece) => isConflict(piece) ? made[next++]?.text ?? piece.marked : piece).join("");
}

/**
 * The decisions that still fit the file. If the player changed the file in the editor in the meantime, only the marks
 * that are left count, and everything else is settled.
 */
export function currentDecisions(text: string, saved: Decisions | undefined): Decisions {
  return saved && applyDecisions(saved) === text
    ? saved
    : { marked: text, made: findConflicts(text).filter(isConflict).map(() => null) };
}

export function decide(decisions: Decisions, index: number, decision: Decision | null): Decisions {
  return { ...decisions, made: decisions.made.map((old, other) => other === index ? decision : old) };
}

export function textOf(kind: "ours" | "theirs" | "both", { ours, theirs }: Conflict): string {
  return { ours, theirs, both: ours + theirs }[kind];
}

/** Pairs of equal parts, in order: what both start with, what both end with, and the longest list in between. */
export function commonParts(one: readonly string[], other: readonly string[]): [number, number][] {
  const shorter = Math.min(one.length, other.length);
  let start = 0;
  while (start < shorter && one[start] === other[start]) {
    start++;
  }
  let end = 0;
  while (end < shorter - start && one.at(-1 - end) === other.at(-1 - end)) {
    end++;
  }
  const [oneEnd, otherEnd] = [one.length - end, other.length - end];
  const lengths = Array.from({ length: one.length + 1 }, () => new Uint16Array(other.length + 1));
  for (let i = oneEnd - 1; i >= start; i--) {
    for (let j = otherEnd - 1; j >= start; j--) {
      lengths[i]![j] = one[i] === other[j] ? lengths[i + 1]![j + 1]! + 1 : Math.max(lengths[i + 1]![j]!, lengths[i]![j + 1]!);
    }
  }
  const middle: [number, number][] = [];
  for (let i = start, j = start; i < oneEnd && j < otherEnd;) {
    if (one[i] === other[j]) {
      middle.push([i++, j++]);
    } else if (lengths[i + 1]![j]! >= lengths[i]![j + 1]!) {
      i++;
    } else {
      j++;
    }
  }
  return [
    ...Array.from({ length: start }, (_, index): [number, number] => [index, index]),
    ...middle,
    ...Array.from({ length: end }, (_, index): [number, number] => [oneEnd + index, otherEnd + index]),
  ];
}

export const linesOf = (text: string) => text.match(/.*\n|.+$/g) ?? [];

/** What stood at each conflict before both people changed the file. Empty if both only added lines there. */
export function linesBefore(pieces: readonly Piece[], base: string): string[] {
  const settled = pieces.map((piece) => isConflict(piece) ? [] : linesOf(piece));
  const baseLines = linesOf(base);
  const pairs = commonParts(settled.flat(), baseLines);
  let above = 0;
  return pieces.flatMap((piece, index) => {
    above += settled[index]!.length;
    if (!isConflict(piece)) {
      return [];
    }
    const start = pairs.findLast(([line]) => line < above)?.[1] ?? -1;
    const end = pairs.find(([line]) => line >= above)?.[1] ?? baseLines.length;
    return [baseLines.slice(start + 1, end).join("")];
  });
}

/** The lines that are new in `after`, counted from 0. A line that only moved to the right is not new, and neither is an empty one. */
export function newLines(before: string, after: string): number[] {
  const [old, now] = [before, after].map((text) => text.split("\n").map((line) => line.trim())) as [string[], string[]];
  const same = new Set(commonParts(old, now).map(([, line]) => line));
  return now.flatMap((line, index) => line && !same.has(index) ? [index] : []);
}

/** How many lines are new, and how many are gone. */
export function countLines(before: string, after: string): { added: number; deleted: number } {
  const [old, now] = [linesOf(before), linesOf(after)];
  const same = commonParts(old, now).length;
  return { added: now.length - same, deleted: old.length - same };
}

/** Splits a text into parts, and marks the ones that are not in the older text. */
export function changedParts(before: string, after: string): { text: string; changed: boolean }[] {
  const words = (text: string) => text.match(/\w+|\s+|[^\w\s]/g) ?? [];
  const now = words(after);
  const same = new Set(commonParts(words(before), now).map(([, index]) => index));
  const parts: { text: string; changed: boolean }[] = [];
  now.forEach((text, index) => {
    const changed = !same.has(index);
    const last = parts.at(-1);
    if (last?.changed === changed) {
      last.text += text;
    } else {
      parts.push({ text, changed });
    }
  });
  return parts;
}
