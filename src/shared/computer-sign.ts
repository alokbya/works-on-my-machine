// How the player's computer is doing after a crash (PC-6) or a restart (PC-9), for someone who is not at the desk.

import { computerPhase, type GameState, restartDone } from "./state.ts";

/** Null while there is nothing to tell. Whoever turned the computer off knows that it is off. */
export function computerSign(state: GameState): string | null {
  switch (computerPhase(state)) {
    case "blue": return "blue screen";
    case "restarting": return `starting again, ${Math.round(restartDone(state) * 100)}%`;
    case "ready": return "the computer is ready";
    default: return null;
  }
}
