// How much of Rash's window is kept. The whole game is saved after every change, so this has to end somewhere.

import type { TerminalEntry } from "../state.ts";

export const LINES_KEPT = 500;
const CHARACTERS_KEPT = 100_000;

/** Like any terminal, this one forgets its oldest text first. */
export function keepNewest(entries: readonly TerminalEntry[], most = CHARACTERS_KEPT): TerminalEntry[] {
  const kept: TerminalEntry[] = [];
  let room = most;
  for (const entry of entries.toReversed()) {
    if (room <= 0) {
      break;
    }
    const text = entry.text.slice(-room);
    kept.unshift(text === entry.text ? entry : { ...entry, text });
    room -= text.length + entry.line.length;
  }
  return kept;
}
