// Plays one whole day in Chrome without a break in the middle: from the commute to the score, with all three tickets.
// The other checks start each part from a prepared state. This one proves that the parts fit together.
// The pictures it takes are in dist-checks/whole-day.
//   npm run check -- whole-day

import assert from "node:assert/strict";
import type { MissionId } from "../src/shared/missions.ts";
import { TEST_SITE } from "../src/shared/state.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../src/shared/time.ts";
import { filesOfAnswer, filesWithAnswer } from "./answers.ts";
import { openSite } from "./browser-page.ts";
import { readContent } from "./files.ts";
import { BANK } from "./bank-files.ts";
import { BUILD_MS, commitAndPush, openTool, replaceFile } from "./play.ts";
import { createReport } from "./report.ts";
import { state, waitForGame } from "./window-game.ts";

const { check, finish } = createReport();
const site = await openSite("dist-checks/game");
const content = readContent();
const { page, problems } = await site.visit({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(30_000);

let pictures = 0;
const picture = (name: string) => page.screenshot({ path: `dist-checks/whole-day/${String(++pictures).padStart(2, "0")}-${name}.png` });

const stage = async () => (await state(page)).story.stage;
const panel = (label: string) => page.getByRole("region", { name: label, exact: true });
const bankPage = () => panel("Browser").frameLocator("iframe");

/** Moves the clock as if the player had read and thought for some minutes. */
const passMinutes = (minutes: number) =>
  page.evaluate((ms) => (window.game as unknown as { advance(ms: number): void }).advance(ms), minutes * REAL_MS_PER_STORY_MINUTE);

/** Presses Space until something is there. */
async function listenUntil(there: () => Promise<boolean>): Promise<void> {
  for (let line = 0; line < 30 && !await there(); line++) {
    await page.keyboard.press("Space");
    await page.waitForTimeout(150);
  }
  assert.ok(await there(), "The conversation did not end");
}

/** Every step needs the one before it, so the first mistake ends the day. */
async function step(name: string, action: () => Promise<void>): Promise<void> {
  let mistake: unknown;
  await check(name, async () => {
    try {
      await action();
    } catch (error) {
      mistake = error;
      throw error;
    }
  });
  if (mistake) {
    await picture("stopped-here").catch(() => {});
    await site.close();
    finish();
    process.exit(1);
  }
}

/** Puts the files of an answer into the editor, but only the ones that are different now. */
async function writeAnswer(mission: MissionId, id: string): Promise<void> {
  const now = await page.evaluate(() => window.game!.services.repository.workingFiles());
  for (const [path, text] of Object.entries(filesOfAnswer(content, mission, id))) {
    if (now[path] !== text) {
      await replaceFile(page, path, text);
    }
  }
}

async function openTicketLink(link: string): Promise<void> {
  const tickets = await openTool(page, "Tickets");
  await tickets.getByRole("link", { name: link }).click();
}

async function finishTicket(mission: MissionId): Promise<void> {
  await page.waitForFunction((id) => window.game!.getState().missions[id].solved, mission, { timeout: BUILD_MS });
  const tickets = await openTool(page, "Tickets");
  await tickets.getByRole("button", { name: "Close ticket", exact: true }).click();
  await page.waitForFunction((id) => window.game!.getState().missions[id].status === "closed", mission);
}

await step("The commute can be skipped as soon as the compiler is ready, and the signature form opens", async () => {
  await page.goto(site.url);
  await waitForGame(page);
  await picture("commute");
  await page.getByRole("button", { name: /Skip to your desk/ }).waitFor({ timeout: 60_000 });
  await page.keyboard.press("Space");
  await page.getByLabel("Full name").waitFor();
  await picture("signature");
  await page.keyboard.type("Alex Rivera");
  await page.keyboard.press("Enter");
});
await step("The first standup ends with the player at work", async () => {
  await picture("first-standup");
  await listenUntil(() => page.getByRole("group", { name: "Your introduction" }).isVisible());
  await picture("introduction");
  await page.keyboard.press("2");
  await listenUntil(async () => await stage() === "work");
  await picture("after-standup");
});
await step("The player gets back to the desk", async () => {
  await sitDown();
  await page.getByRole("navigation", { name: "Task bar" }).waitFor();
  await picture("desk");
});

await step("Ticket 1: from the crash to the closed ticket", async () => {
  await openTicketLink("Walter Lindqvist");
  await panel("Browser").getByText("Nullable object must have a value").first().waitFor();
  await picture("mission-1-crash");
  await writeAnswer("mission-1", "fix");
  assert.match(await commitAndPush(page, "TP-1042: Show Open for open accounts"), /^Pushed 1 commit/);
  await picture("mission-1-pushed");
  await finishTicket("mission-1");
  await picture("mission-1-closed");
});
await step("Diane writes, and a friendly answer raises her opinion", async () => {
  const before = (await state(page)).people.opinion;
  await passMinutes(14);
  const chat = await openTool(page, "Deskside");
  const answer = chat.getByRole("button", { name: /Their number is right/ });
  // Other messages, such as Marcus's about the last change, can come first.
  for (let minute = 0; minute < 15 && !await answer.isVisible(); minute++) {
    await passMinutes(1);
    await chat.getByRole("navigation").getByRole("button", { name: /Diane/ }).click();
  }
  await picture("diane-writes");
  await answer.click();
  await page.waitForFunction((old) => window.game!.getState().people.opinion > old, before);
});
await step("Ticket 2: from the wrong total to the closed ticket", async () => {
  await openTicketLink("Priscilla Boone's statement for October");
  await bankPage().getByText("Total of all transactions: $1,114.50").waitFor();
  await picture("mission-2-wrong-total");
  await writeAnswer("mission-2", "fix");
  assert.match(await commitAndPush(page, "TP-1047: Count the whole last day of the month"), /^Pushed 1 commit/);
  await finishTicket("mission-2");
  await picture("mission-2-closed");
});
await step("Ticket 3: from the missing column over a merge conflict to the closed ticket", async () => {
  await openTicketLink("customer list");
  await bankPage().getByRole("row").filter({ hasText: "Walter Lindqvist" }).waitFor();
  await picture("mission-3-customer-list");
  await writeAnswer("mission-3", "without-branch");
  assert.match(await commitAndPush(page, "TP-1051: Show when we last contacted a customer"), /refused your push/);
  await picture("mission-3-refused");
  const studio = panel("Lanternworks Studio");
  await studio.getByRole("button", { name: "Pull" }).click();
  await studio.getByRole("region", { name: "Conflict 1 of 3" }).waitFor();
  await picture("mission-3-conflict");
  for (const place of [1, 2, 3]) {
    await studio.getByRole("region", { name: `Conflict ${place} of 3` }).getByRole("button", { name: "Keep both" }).click();
  }
  await picture("mission-3-conflict-decided");
  await studio.getByRole("button", { name: "Test the result" }).click();
  await studio.getByRole("button", { name: "Go to the commit" }).click();
  await picture("mission-3-merge-tested");
  // Both columns are there now, exactly as in the correct answer.
  const merged = await page.evaluate(() => window.game!.services.repository.workingFiles());
  assert.equal(merged[BANK.customerList], filesWithAnswer(content, "mission-3", "fix")[BANK.customerList]);
  assert.match(await commitAndPush(page, "Merge Sam's branch column"), /^Pushed 2 commits/);
  await finishTicket("mission-3");
  const browser = await openTool(page, "Browser");
  await browser.getByLabel("Address").fill(`${TEST_SITE}/customers`);
  await browser.getByLabel("Address").press("Enter");
  await browser.getByRole("button", { name: "Reload" }).click();
  await bankPage().getByRole("columnheader", { name: "Last contacted" }).waitFor();
  await picture("mission-3-both-columns");
});

await step("With three closed tickets the player goes home early", async () => {
  await page.getByRole("button", { name: "Go home" }).first().click();
  await panel("Go home").getByRole("button", { name: "Go home" }).click();
  assert.equal(await stage(), "final-standup");
});
await step("The final standup leads to a score that adds up", async () => {
  await picture("final-standup");
  await listenUntil(() => page.getByRole("group", { name: "Your update" }).isVisible());
  await picture("update");
  await page.keyboard.press("1");
  await listenUntil(async () => await stage() === "score");
  await page.waitForTimeout(2000); // The bars grow.
  await picture("score");
  const { story, people } = await state(page);
  assert.deepEqual(story.score, { tickets: 60, opinion: Math.round(people.opinion / 4), update: 15 });
});
await step("Nothing went wrong on the page during the whole day", () => Promise.resolve(assert.deepEqual(problems, [])));

await site.close();
finish();

/** From the standup area to the chair: with the placeholder's button, or on foot in the 3D office. */
async function sitDown(): Promise<void> {
  const plain = page.getByRole("button", { name: "Go to the desk" });
  const room = page.locator('[data-scene="ready"] canvas');
  await plain.or(room).first().waitFor({ timeout: 60_000 });
  if (await plain.isVisible()) {
    await plain.click();
    return;
  }
  await walkTo({ x: 9.9, z: 5.5 }); // The opening of the player's cubicle
  await walkTo({ x: 9.4, z: 4.4 });
  await turnTo({ x: 8.6, z: 3.7 }); // The chair. Its button only shows while the player more or less looks at it.
  await page.getByRole("button", { name: "Sit down at your desk" }).waitFor().catch(async (error: Error) => {
    throw new Error(`${error.message}\nThe player stands at ${JSON.stringify(await pose())}`);
  });
  await page.keyboard.press("KeyE");
}

type Point = { x: number; z: number };

function pose(): Promise<Point & { yaw: number }> {
  return page.evaluate(() => (document.querySelector("[data-scene] canvas") as HTMLCanvasElement & { officePose(): { x: number; z: number; yaw: number } }).officePose());
}

/** How far the player has to turn to look at something. Without a turn, the player looks towards smaller z. */
async function turnLeftTo(target: Point): Promise<number> {
  const { x, z, yaw } = await pose();
  const turn = Math.atan2(x - target.x, z - target.z) - yaw;
  return Math.atan2(Math.sin(turn), Math.cos(turn));
}

/** Turns with short presses, because a slow computer notices the end of a long one late. */
async function turnTo(target: Point): Promise<void> {
  const end = Date.now() + 30_000;
  for (let left = await turnLeftTo(target); Math.abs(left) > 0.5; left = await turnLeftTo(target)) {
    assert.ok(Date.now() < end, `The player does not look at ${JSON.stringify(target)}`);
    const key = left > 0 ? "ArrowLeft" : "ArrowRight";
    await page.keyboard.down(key);
    await page.waitForTimeout(Math.abs(left) * 300);
    await page.keyboard.up(key);
    await page.waitForTimeout(300);
  }
}

/** Walks with real keys: turns with the arrows, and holds W while the view points the right way. */
async function walkTo(target: Point): Promise<void> {
  const end = Date.now() + 60_000;
  const held = new Set<string>();
  const hold = async (key: string, wanted: boolean) => {
    if (wanted && !held.has(key)) {
      held.add(key);
      await page.keyboard.down(key);
    } else if (!wanted && held.delete(key)) {
      await page.keyboard.up(key);
    }
  };
  for (let there = false; !there;) {
    assert.ok(Date.now() < end, `The player did not get to ${JSON.stringify(target)}`);
    const { x, z } = await pose();
    const left = await turnLeftTo(target);
    there = Math.hypot(target.x - x, target.z - z) < 0.3;
    await hold("ArrowLeft", !there && left > 0.14);
    await hold("ArrowRight", !there && left < -0.14);
    await hold("KeyW", !there && Math.abs(left) < 0.5);
    await page.waitForTimeout(40);
  }
}
