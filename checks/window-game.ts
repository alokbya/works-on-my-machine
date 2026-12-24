// Controls the game through `window.game`, which only development and the checks' own builds have.

import type { Page } from "playwright-core";
import type { GameEvent } from "../src/shared/events.ts";
import type { GameState } from "../src/shared/state.ts";

export async function waitForGame(page: Page): Promise<void> {
  await page.waitForFunction(() => window.game);
}

/** Sends events in order. Fails if the game refuses one. */
export async function send(page: Page, ...events: GameEvent[]): Promise<void> {
  const refused = await page.evaluate((all) => all.find((event) => !window.game!.send(event)), events);
  if (refused) {
    throw new Error(`The game refused ${JSON.stringify(refused)}`);
  }
}

export const state = (page: Page): Promise<GameState> => page.evaluate(() => window.game!.getState());

/** From the commute to the start of the workday. */
export async function startWork(page: Page): Promise<void> {
  await send(
    page,
    { type: "story/commute-finished" },
    { type: "story/signature-created", name: "Alex", pronouns: { subject: "they", object: "them", possessive: "their", verbs: "plural" } },
    { type: "story/introduction-chosen", introduction: "modest" },
  );
}
