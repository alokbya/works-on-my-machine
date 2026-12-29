// Controls the game through `window.game`, which only development and the checks' own builds have.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { GameEvent } from "../src/shared/events.ts";
import type { Crash, GameState } from "../src/shared/state.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../src/shared/time.ts";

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

type HeldGame = { advance(ms: number): void; advanceByHand?(ms: number): void; getState(): GameState };

/**
 * Stops the clock without a pause. Only waitForCrash moves it from now on, so a slow computer has time to look at a phase
 * that lasts a few seconds, and nobody comes to the desk meanwhile.
 */
export const holdClock = (page: Page): Promise<void> => page.evaluate(() => {
  const game = window.game as unknown as HeldGame;
  game.advanceByHand = game.advance;
  game.advance = () => {};
});

/** Moves the held clock in short steps until the player's computer is in this phase of its crash (PC-6). */
export async function waitForCrash(page: Page, phase: Crash["phase"]): Promise<void> {
  const reached = await page.evaluate((wanted) => {
    const game = window.game as unknown as Required<HeldGame>;
    for (let step = 0; step < 400 && game.getState().computer.crash?.phase !== wanted; step++) {
      game.advanceByHand(2500);
    }
    return game.getState().computer.crash?.phase;
  }, phase);
  if (reached !== phase) {
    throw new Error(`The computer's crash is "${reached}" and not "${phase}"`);
  }
}

/** Moves the held clock in short steps until a computer that starts is ready (PC-9). */
export async function waitForStart(page: Page): Promise<void> {
  const phase = await page.evaluate(() => {
    const game = window.game as unknown as Required<HeldGame>;
    for (let step = 0; step < 40 && game.getState().computer.power?.phase === "restarting"; step++) {
      game.advanceByHand(2500);
    }
    return game.getState().computer.power?.phase;
  });
  if (phase === "restarting") {
    throw new Error("The computer does not finish starting");
  }
}

/** Lets story minutes pass, in steps as short as the game's own. */
export const letPass = (page: Page, minutes: number): Promise<void> => page.evaluate((ms) => {
  for (let passed = 0; passed < ms; passed += 1000) {
    (window.game as unknown as HeldGame).advance(1000);
  }
}, minutes * REAL_MS_PER_STORY_MINUTE);

/** Lets the day go on until something is true. The player answers Diane right away, because nobody asks for a review while she waits. */
export async function passUntil(page: Page, done: () => Promise<boolean>, most = 300): Promise<void> {
  for (let minute = 0; minute < most && !await done(); minute++) {
    await letPass(page, 1);
    await page.evaluate(() => {
      const { question, messages } = (window.game as unknown as { ownData(id: string): { getState(): {
        question: { message: string } | null; messages: { id: string; replies: { text: string }[] }[];
      } } }).ownData("people-and-time").getState();
      const reply = question && messages.find(({ id }) => id === question.message)?.replies[0];
      if (question && reply) {
        window.game!.send({ type: "chat/replied", id: question.message, reply: reply.text });
      }
    });
  }
  assert.ok(await done(), `Nothing happened in ${most} minutes`);
}

/** From the commute to the start of the workday. */
export async function startWork(page: Page): Promise<void> {
  await send(
    page,
    { type: "story/commute-finished" },
    { type: "story/signature-created", name: "Alex", pronouns: { subject: "they", object: "them", possessive: "their", verbs: "plural" } },
    { type: "story/introduction-chosen", introduction: "modest" },
  );
}

/**
 * Takes out of the save what days have only since PC-11, as if this one had begun before: no branches, no pull requests, and
 * a master that takes every push. The game has to be saved already, and starts again from the changed save.
 */
export async function makeOldDay(page: Page): Promise<void> {
  // An empty page in place of the game, once, so that nothing saves over the change.
  await page.route(page.url(), (route) => route.fulfill({ contentType: "text/html", body: '<link rel="icon" href="data:,">' }), { times: 1 });
  await page.reload();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const opening = indexedDB.open("works-on-my-machine");
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const transaction = opening.result.transaction("saves", "readwrite");
      const store = transaction.objectStore("saves");
      const loading = store.get("current");
      loading.onsuccess = () => {
        const { parts } = loading.result as { parts: Record<string, { state: Record<string, unknown> }> };
        delete parts["developer-tools"]!.state["refs"];
        delete parts["developer-tools"]!.state["requests"];
        delete parts["people-and-time"]!.state["requests"];
        store.put(loading.result, "current");
      };
      transaction.oncomplete = () => { opening.result.close(); resolve(); };
      transaction.onabort = () => reject(transaction.error);
    };
  }));
  await page.reload();
  await waitForGame(page);
}
