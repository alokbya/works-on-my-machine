// How the player's computer is doing after a crash (PC-6), for someone who is not at the desk.

import { type GameState, restartDone } from "./state.ts";

/** Null while there is nothing to tell: no crash, or the player already knows that the computer is back. */
export function computerSign(state: GameState): string | null {
  switch (state.computer.crash?.phase) {
    case "blue": return "blue screen";
    case "restarting": return `starting again, ${Math.round(restartDone(state) * 100)}%`;
    case "ready": return "the computer is ready";
    default: return null;
  }
}
