// Decides whether the player's computer crashes today, and when (PC-6). Nothing here ever reaches the screen.

import { CRASH_CHANCE, FIRST_CRASH, LAST_CRASH, type StoryMinutes } from "../shared/time.ts";

/**
 * The earliest moment for today's crash, or undefined on the nine days out of ten without one. The computer then waits
 * until the player looks at it, so a planned crash comes a little later, or not at all.
 */
export function chooseCrash(random: () => number = Math.random): StoryMinutes | undefined {
  return random() < CRASH_CHANCE ? FIRST_CRASH + Math.floor(random() * (LAST_CRASH - FIRST_CRASH)) : undefined;
}
