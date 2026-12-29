// Closing a ticket by hand, in the ticket system and with Rash.

import { canCloseEarly, type MissionId } from "./missions.ts";
import type { Game } from "./parts.ts";
import { PEOPLE } from "./people.ts";

/**
 * Closes a ticket that the test site solves, or one whose pull request is still on its way (PC-11). Returns why that is not
 * possible, or null.
 */
export function closeTicket(game: Game, id: MissionId): string | null {
  const { ticket, limitTest } = game.missions[id]!;
  const progress = game.getState().missions[id];
  if (progress.solved && game.send({ type: "mission/ticket-closed", mission: id }) || canCloseEarly(progress) && game.send({ type: "mission/closed-early", mission: id })) {
    return null;
  }
  return progress.untested && limitTest ? limitTest.refused
    : `${PEOPLE[ticket.from].name} tried the test site, and the problem is still there. `
      + "A ticket can only close when the test site runs code that solves it: get your change onto master, and wait for Build Mule to deploy.";
}

/** What the player should know about a ticket that is closed before its fix is on the test site. */
export const CLOSED_EARLY = "It counts after the merge, when the test site is right. If it isn't, the ticket opens again.";
