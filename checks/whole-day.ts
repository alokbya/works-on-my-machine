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
import { coworkerRequestIds } from "./coworker-request-format.ts";
import { readContent } from "./files.ts";
import { BANK } from "./bank-files.ts";
import { commitAndPush, mergeAndDeploy, openRequest, openTool, replaceFile, ticketCloses } from "./play.ts";
import { createReport } from "./report.ts";
import { pose, turnTo, walkTo } from "./walk.ts";
import { passUntil, state, waitForGame } from "./window-game.ts";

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
  await ticketCloses(page, mission);
  await openTool(page, "Tickets");
}

/** Two coworkers ask for a review on this day, too. The player never answers them, and nothing has to wait for that (PC-14). */
await page.addInitScript((ids) => { window.todaysCoworkerRequests = ids; }, coworkerRequestIds(content).filter((_, index) => index % 2 === 0));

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
  const request = await openRequest(page);
  await picture("mission-1-pull-request");
  await mergeAndDeploy(request);
  await picture("mission-1-merged");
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
  await mergeAndDeploy(await openRequest(page));
  await finishTicket("mission-2");
  await picture("mission-2-closed");
});
await step("Ticket 3: from the missing column over a merge conflict to the closed ticket", async () => {
  await openTicketLink("customer list");
  await bankPage().getByRole("row").filter({ hasText: "Walter Lindqvist" }).waitFor();
  await picture("mission-3-customer-list");
  await writeAnswer("mission-3", "without-branch");
  assert.match(await commitAndPush(page, "TP-1051: Show when we last contacted a customer"), /^Pushed 1 commit/);
  await (await openRequest(page)).getByText("Conflicts with master in CustomerList.tsx.").waitFor();
  await picture("mission-3-not-yet");
  const studio = await openTool(page, "Lanternworks Studio");
  await studio.getByRole("button", { name: "Update from master" }).click();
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
  assert.match(await commitAndPush(page, "Merge Sam's branch column"), /^Pushed 3 commits/);
  await mergeAndDeploy(await openRequest(page));
  await finishTicket("mission-3");
  const browser = await openTool(page, "Browser");
  await browser.getByLabel("Address").fill(`${TEST_SITE}/customers`);
  await browser.getByLabel("Address").press("Enter");
  await browser.getByRole("button", { name: "Reload" }).click();
  await bankPage().getByRole("columnheader", { name: "Last contacted" }).waitFor();
  await picture("mission-3-both-columns");
});

await step("A coworker asks for a review, which the player leaves to the others", async () => {
  await passUntil(page, async () => (await state(page)).coworkerRequests!.some(({ status }) => status === "open"), 120);
  await picture("asked-for-a-review");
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
await step("What the coworkers wanted to have reviewed is done without the player", async () => {
  const { coworkerRequests } = await state(page);
  assert.equal(coworkerRequests?.length, 2);
  assert.ok(coworkerRequests.some(({ status }) => status === "merged"));
  assert.ok(coworkerRequests.every(({ status, review }) => status !== "open" && !review));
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
  await walkTo(page, { x: 9.9, z: 5.5 }); // The opening of the player's cubicle
  await walkTo(page, { x: 9.4, z: 4.4 });
  await turnTo(page, { x: 8.6, z: 3.7 }); // The chair. Its button only shows while the player more or less looks at it.
  await page.getByRole("button", { name: "Sit down at your desk" }).waitFor().catch(async (error: Error) => {
    throw new Error(`${error.message}\nThe player stands at ${JSON.stringify(await pose(page))}`);
  });
  await page.keyboard.press("KeyE");
}
