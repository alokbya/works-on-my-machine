// Walks through the 3D office with real keys.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";

export interface Point {
  readonly x: number;
  readonly z: number;
}

/** Meters and radians per second, as in src/office/scene/player-rig.ts. */
const WALKING = 2.7;
const TURNING = 2.1;
const LONGEST_WALK_SECONDS = 1.5;
const LIMIT_MS = 60_000;

/** Where the player stands. Without a turn, the player looks towards smaller z. */
export function pose(page: Page): Promise<Point & { readonly yaw: number }> {
  return page.evaluate(() => (document.querySelector("[data-scene] canvas") as HTMLCanvasElement & { officePose(): { x: number; z: number; yaw: number } }).officePose());
}

/**
 * Holds a key for a moment, and waits until the player stands still. The page itself lets go of the key: from here, that
 * message can take a second on a slow computer, and the player would walk on until then.
 */
async function hold(page: Page, key: string, seconds: number): Promise<void> {
  await page.evaluate(([code, ms]) => {
    window.addEventListener("keydown", () => setTimeout(() => window.dispatchEvent(new KeyboardEvent("keyup", { code })), ms), { once: true });
  }, [key, seconds * 1000] as const);
  await page.keyboard.down(key);
  await page.waitForTimeout(seconds * 1000);
  for (let before = "", now = "-"; now !== before;) {
    before = now;
    await page.waitForTimeout(100);
    now = JSON.stringify(await pose(page));
  }
  await page.keyboard.up(key);
}

/** Turns until something is almost straight ahead. `within` says how exactly, in radians. */
export async function turnTo(page: Page, target: Point, within = 0.4): Promise<void> {
  for (const end = Date.now() + LIMIT_MS; ;) {
    const { x, z, yaw } = await pose(page);
    const turn = Math.atan2(x - target.x, z - target.z) - yaw;
    const left = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(left) < within) {
      return;
    }
    assert.ok(Date.now() < end, `The player does not look at ${JSON.stringify(target)}`);
    await hold(page, left > 0 ? "ArrowLeft" : "ArrowRight", Math.abs(left) / TURNING);
  }
}

/** Walks straight to a place, and stands there. */
export async function walkTo(page: Page, target: Point): Promise<void> {
  for (const end = Date.now() + LIMIT_MS; ;) {
    const { x, z } = await pose(page);
    const away = Math.hypot(target.x - x, target.z - z);
    if (away < 0.3) {
      return;
    }
    assert.ok(Date.now() < end, `The player did not get to ${JSON.stringify(target)}, and stands at ${JSON.stringify({ x, z })}`);
    await turnTo(page, target, 0.14);
    await hold(page, "KeyW", Math.min(away / WALKING, LONGEST_WALK_SECONDS));
  }
}
