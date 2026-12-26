// Plays missions 2 and 3 in Chrome like a person: from the open ticket to the closed one, with clicks and keys, and
// with the mistakes that INTENT.md expects. Each mission has a visitor of its own, who starts at the end of the mission
// before. Mission 1 is played in src/computer/browser-check.ts.
//   npm run check -- missions

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { MissionId } from "../src/shared/missions.ts";
import { TEST_SITE } from "../src/shared/state.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../src/shared/time.ts";
import { filesWithAnswer } from "./answers.ts";
import { openSite } from "./browser-page.ts";
import { readContent } from "./files.ts";
import { BANK } from "./bank-files.ts";
import { BUILD_MS, clickIntoCode, commitAndPush, openFile, openTool, replaceFile } from "./play.ts";
import { createReport } from "./report.ts";
import { send, startWork, state, waitForGame } from "./window-game.ts";

const { check, finish } = createReport();
const site = await openSite("dist-checks/game");
const content = readContent();
/** Every step needs the one before it, so the first mistake ends a mission. */
class StoppedHere extends Error {}
async function step(name: string, action: () => Promise<void>): Promise<void> {
  let failed = false;
  await check(name, async () => {
    try {
      await action();
    } catch (error) {
      failed = true;
      throw error;
    }
  });
  if (failed) {
    throw new StoppedHere();
  }
}

/** One file as an answer leaves it. */
const answer = (mission: MissionId, id: string, path: string) => filesWithAnswer(content, mission, id)[path]!;

const file = (page: Page, path: string) =>
  page.evaluate(async (name) => (await window.game!.services.repository.workingFiles())[name]!, path);
const bankPage = (page: Page) => page.getByRole("region", { name: "Browser", exact: true }).frameLocator("iframe");

async function goTo(page: Page, address: string) {
  const browser = await openTool(page, "Browser");
  await browser.getByLabel("Address").fill(address);
  await browser.getByLabel("Address").press("Enter");
  return browser;
}

// Editing

async function goToStart(page: Page): Promise<void> {
  await clickIntoCode(page.getByRole("region", { name: "Lanternworks Studio", exact: true }));
  await page.keyboard.press("Control+Home");
}

/** Selects the first place where the open file contains a text, with the editor's own search. */
async function find(page: Page, text: string): Promise<void> {
  await goToStart(page);
  await page.keyboard.press("Control+f");
  await page.keyboard.press("Control+a"); // The search box may still hold the last search.
  await page.keyboard.insertText(text);
  await page.locator(".find-widget.visible .matchesCount").filter({ hasText: /^1 of/ }).waitFor();
  await page.keyboard.press("Escape");
}

/** Pastes at the cursor, or over the selection. */
const paste = (page: Page, text: string) => page.evaluate((pasted) => {
  const clipboardData = new DataTransfer();
  clipboardData.setData("text/plain", pasted);
  document.activeElement!.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
}, text);

/** The new text must not start with a bracket or a quote, because the editor would put a pair of them around the old one. */
async function typeOver(page: Page, old: string, text: string): Promise<void> {
  await find(page, old);
  await page.keyboard.type(text);
}

/** Pastes new lines below the line that contains a text. */
async function pasteBelow(page: Page, line: string, ...lines: string[]): Promise<void> {
  await find(page, line);
  await page.keyboard.press("End");
  await paste(page, lines.map((text) => `\n${text}`).join(""));
}

// Tools

async function runTests(page: Page, result: "All tests passed" | "Tests failed"): Promise<void> {
  const studio = await openTool(page, "Lanternworks Studio");
  await studio.getByRole("button", { name: "Run tests" }).click();
  await studio.getByRole("status").getByText(result).waitFor({ timeout: BUILD_MS });
}

/** Waits for Build Mule to finish the build of a commit, and returns its log. */
async function buildLog(page: Page, message: string, result: "Passed" | "Tests failed"): Promise<string> {
  const mule = await openTool(page, "Build Mule");
  const entry = mule.getByRole("navigation", { name: "Builds" }).getByRole("button", { name: message });
  await entry.getByText(result, { exact: true }).waitFor({ timeout: BUILD_MS });
  await entry.click();
  return mule.getByLabel(/^Log of build/).innerText();
}

async function closeTicket(page: Page, mission: MissionId): Promise<void> {
  const tickets = await openTool(page, "Tickets");
  await tickets.getByRole("button", { name: "Close ticket", exact: true }).click();
  await page.waitForFunction((id) => window.game!.getState().missions[id].status === "closed", mission);
}

async function ticketStaysOpen(page: Page, mission: MissionId): Promise<void> {
  const tickets = await openTool(page, "Tickets");
  await tickets.getByRole("button", { name: "Close ticket", exact: true }).click();
  await tickets.getByText("the problem is still there").waitFor();
  assert.equal((await state(page)).missions[mission].status, "open");
}

/** How fast this computer is must not decide whether Diane stands at the desk in the middle of a check. */
const keepDianeAway = (page: Page) => page.evaluate(() => {
  window.game!.listen((event) => {
    if (event.type === "visit/started") {
      window.game!.send({ type: "visit/ended", person: event.person });
    }
  });
});

/** A new game in which the earlier missions are finished through the same buttons, with one push for all of them. */
async function visitor(first: MissionId, before: readonly MissionId[], play: (page: Page) => Promise<void>): Promise<void> {
  const { page, problems } = await site.visit({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(30_000);
  try {
    await page.goto(site.url);
    await waitForGame(page);
    await keepDianeAway(page);
    await startWork(page);
    await send(page, { type: "player/moved-to", place: "desk" });
    await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
    const last = before.at(-1)!;
    const finished = filesWithAnswer(content, last, "fix");
    for (const [path, text] of Object.entries(finished).filter(([name, now]) => content[`codebases/bank/code/${name}`] !== now)) {
      await replaceFile(page, path, text);
    }
    assert.match(await commitAndPush(page, "Everything before this mission"), /^Pushed 1 commit/);
    await page.waitForFunction((id) => window.game!.getState().missions[id].solved, last, { timeout: BUILD_MS });
    for (const mission of before) {
      await closeTicket(page, mission);
    }

    assert.equal((await state(page)).missions[first].status, "open");
    const started = performance.now();
    await play(page);
    const minutes = (performance.now() - started) / REAL_MS_PER_STORY_MINUTE;
    console.log(`      ${first} takes ${minutes.toFixed(1)} story minutes without any time to read or think`);
  } catch (error) {
    await page.screenshot({ path: `dist-checks/missions-${first}-failed.png` }).catch(() => {});
    if (!(error instanceof StoppedHere)) {
      await check(`${first}: stopped early`, () => { throw error; });
    }
  }
  await check(`${first}: no errors, blocked files or requests to other sites`, () => assert.deepEqual(problems, []));
  await page.context().close();
}

const OCTOBER = `${TEST_SITE}/customers/3/statements/2015-10`;

async function playMission2(page: Page): Promise<void> {
  const studio = page.getByRole("region", { name: "Lanternworks Studio", exact: true });

  await step("Mission 2: the ticket names both totals, and its link opens the wrong one", async () => {
    const tickets = await openTool(page, "Tickets");
    await tickets.getByRole("heading", { name: "October statement doesn't match what the branch calculated" }).waitFor();
    const text = await tickets.getByRole("article").innerText();
    assert.ok(text.includes("$1,114.50") && text.includes("$1,052.26"), text);
    assert.equal((await state(page)).missions["mission-2"].problemSeen, false);
    await tickets.getByRole("link", { name: "Priscilla Boone's statement for October" }).click();
    await bankPage(page).getByText("Total of all transactions: $1,114.50").waitFor();
    assert.equal((await state(page)).missions["mission-2"].problemSeen, true);
  });
  await step("Mission 2: Rowkeeper shows what was posted on the last day of October, and right after it", async () => {
    const rowkeeper = await openTool(page, "Rowkeeper");
    await rowkeeper.getByLabel("SQL").fill("SELECT description, amount_cents, posted_at FROM transactions WHERE customer_id = 3 ORDER BY posted_at");
    await rowkeeper.getByRole("button", { name: "Run query" }).click();
    for (const moment of ["2015-10-31 10:14:05", "2015-10-31 23:59:42", "2015-11-01 00:00:00"]) {
      await rowkeeper.getByRole("cell", { name: moment }).waitFor();
    }
  });
  await step("Mission 2: the tests pass with the mistake, and the ticket still cannot be closed", async () => {
    await runTests(page, "All tests passed");
    await ticketStaysOpen(page, "mission-2");
  });

  await step("Mission 2: the line from the online shop does not compile until its names are changed", async () => {
    await openFile(page, BANK.statement);
    await find(page, "transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt <= monthEnd)");
    await paste(page, "orders.Where(o => o.OrderDate >= start && o.OrderDate < end.AddDays(1))");
    await studio.getByRole("tab", { name: /^Problems/ }).click();
    await studio.getByText("The name 'orders' does not exist in the current context").waitFor();
    await typeOver(page, "orders", "transactions");
    await typeOver(page, "OrderDate", "PostedAt");
    await typeOver(page, "OrderDate", "PostedAt");
    await typeOver(page, "= start", "= monthStart");
    await typeOver(page, "end.AddDays", "monthEnd.AddDays");
    await studio.getByText("No errors in the code").waitFor();
    assert.equal(await file(page, BANK.statement), answer("mission-2", "fix-renamed-from-the-shop", BANK.statement));
  });
  const OLD_TEST = "Expected: 1114.50  But was: 1052.26";
  await step("Mission 2: now the old test fails, in Studio and in Build Mule, and the test site stays as it was", async () => {
    await runTests(page, "Tests failed");
    await studio.getByText(OLD_TEST).first().waitFor();
    const { deployed } = (await state(page)).computer;
    assert.match(await commitAndPush(page, "TP-1047: Count the last day of the month"), /^Pushed 1 commit/);
    const log = await buildLog(page, "TP-1047: Count the last day of the month", "Tests failed");
    assert.ok(log.includes("FAIL  StatementTests.OctoberTotalMatchesTheStatement") && log.includes(OLD_TEST), log);
    assert.equal((await state(page)).computer.deployed, deployed);
    await ticketStaysOpen(page, "mission-2");
  });
  await step("Mission 2: with the ticket's total in the old test, Build Mule passes and deploys", async () => {
    await openFile(page, BANK.statementTests);
    await typeOver(page, "1114.50m", "1052.26m");
    await runTests(page, "All tests passed");
    assert.match(await commitAndPush(page, "TP-1047: Expect what the branch calculated"), /^Pushed 1 commit/);
    await buildLog(page, "TP-1047: Expect what the branch calculated", "Passed");
  });
  await step("Mission 2: the statement is right, the ticket closes, and the next one arrives", async () => {
    await goTo(page, OCTOBER);
    await bankPage(page).getByText("Total of all transactions: $1,052.26").waitFor();
    await closeTicket(page, "mission-2");
    assert.equal((await state(page)).missions["mission-3"].status, "open");
  });
}

const { customer: CUSTOMER, customerList: LIST, customerRepository: REPOSITORY } = BANK;
const MARKERS = ["<<<<<<<", "=======", ">>>>>>>"];

async function playMission3(page: Page): Promise<void> {
  const studio = page.getByRole("region", { name: "Lanternworks Studio", exact: true });
  const problems = studio.getByRole("tab", { name: /^Problems/ });
  const rowOf = (name: string) => bankPage(page).getByRole("row").filter({ hasText: name });

  await step("Mission 3: the ticket says what the column shows, and its link opens the list without it", async () => {
    const tickets = await openTool(page, "Tickets");
    await tickets.getByRole("heading", { name: "Show in the customer list when we last contacted each customer" }).waitFor();
    const text = await tickets.getByRole("article").innerText();
    assert.ok(["Last contacted", "2015-10-28", "Never"].every((part) => text.includes(part)), text);
    await tickets.getByRole("link", { name: "customer list" }).click();
    await rowOf("Walter Lindqvist").waitFor();
    assert.equal(await bankPage(page).getByRole("columnheader", { name: "Last contacted" }).count(), 0);
    assert.equal((await state(page)).missions["mission-3"].problemSeen, true);
  });
  await step("Mission 3: Rowkeeper has the dates, and some of them are empty", async () => {
    const rowkeeper = await openTool(page, "Rowkeeper");
    await rowkeeper.getByRole("button", { name: "Table customers" }).click();
    await rowkeeper.getByRole("columnheader", { name: "last_contacted_on" }).waitFor();
    await rowkeeper.getByRole("cell", { name: "2015-10-28 16:40:00" }).waitFor();
    assert.equal(await rowkeeper.getByRole("cell", { name: "NULL", exact: true }).count(), 4);
  });

  await step("Mission 3: C# sends the date", async () => {
    await openFile(page, CUSTOMER);
    await pasteBelow(page, "public int CustomerSince", "        public DateTime? LastContacted { get; set; }");
    await problems.click();
    await studio.getByText("The type or namespace name 'DateTime' could not be found").first().waitFor();
    await goToStart(page);
    await paste(page, "using System;\n\n");
    await studio.getByText("No errors in the code").waitFor();
    assert.equal(await file(page, CUSTOMER), answer("mission-3", "fix", CUSTOMER));
    await openFile(page, REPOSITORY);
    await typeOver(page, "customer_since FROM", "customer_since, last_contacted_on FROM");
    await find(page, "GetDateTime(\"customer_since\").Year");
    await page.keyboard.press("End");
    await paste(page, ",\n                LastContacted = row.GetNullableDateTime(\"last_contacted_on\")");
    await studio.getByText("No errors in the code").waitFor();
    assert.equal(await file(page, REPOSITORY), answer("mission-3", "fix", REPOSITORY));
  });
  await step("Mission 3: the blog's function needs a type, and the interface needs the field", async () => {
    await openFile(page, LIST);
    await pasteBelow(page, "<th>Customer since</th>", "            <th>Last contacted</th>");
    await pasteBelow(page, "<td>{customer.customerSince}</td>", "              <td>{formatDay(customer.lastContacted)}</td>");
    await problems.click();
    await studio.getByText("Property 'lastContacted' does not exist on type 'Customer'").first().waitFor();
    await pasteBelow(page, "customerSince: number;", "  lastContacted: string | null;");
    await find(page, "export default");
    await page.keyboard.press("Home");
    // The popular answer: it says nothing about customers without a date.
    await paste(page, "function formatDay(text) {\n  return text.slice(0, 10);\n}\n\n");
    await studio.getByText("Parameter 'text' implicitly has an 'any' type").first().waitFor();
    await typeOver(page, "text)", "text: any)");
    await studio.getByText("No errors in the code").waitFor();
  });

  await step("Mission 3: the server refuses the push, because Sam was faster", async () => {
    assert.match(await commitAndPush(page, "TP-1051: Show when we last contacted a customer"),
      /^The server refused your push, because it has 1 commit by Sam Whitfield/);
  });
  await step("Mission 3: the pull ends in a conflict in one file, in three places", async () => {
    await studio.getByRole("button", { name: "Pull" }).click();
    await studio.getByText(/you both changed the same lines in CustomerList\.tsx\./).waitFor();
    await studio.getByText("Merge in progress").waitFor();
    const text = await file(page, LIST);
    assert.deepEqual(MARKERS.map((marker) => text.split("\n").filter((line) => line.startsWith(marker)).length), [3, 3, 3], text);
    assert.equal(await file(page, REPOSITORY), answer("mission-3", "fix", REPOSITORY));
    await studio.getByLabel("Commit message").fill("Too early");
    await studio.getByRole("button", { name: "Commit", exact: true }).click();
    await studio.getByText(/still has conflict markers/).waitFor();
  });
  await step("Mission 3: the conflict is still there after a reload of the page", async () => {
    const before = await file(page, LIST);
    await page.reload();
    await waitForGame(page);
    await keepDianeAway(page);
    await openTool(page, "Lanternworks Studio");
    assert.equal(await file(page, LIST), before);
    await studio.getByRole("tab", { name: /^Git/ }).click();
    await studio.getByText("Merge in progress").waitFor();
  });
  await step("Mission 3: without the lines with markers, both columns stay", async () => {
    await openFile(page, LIST);
    for (const marker of [...MARKERS, ...MARKERS, ...MARKERS]) {
      await find(page, marker);
      await page.keyboard.press("Control+Shift+K"); // Deletes the line.
    }
    await studio.getByText("No errors in the code").waitFor();
    assert.equal(await file(page, LIST), answer("mission-3", "crash-never-contacted", LIST));
    assert.match(await commitAndPush(page, "Merge Sam's branch column"), /^Pushed 2 commits/);
  });

  await step("Mission 3: Build Mule is happy, the page crashes for customers who were never contacted, and the ticket stays open", async () => {
    await buildLog(page, "Merge Sam's branch column", "Passed");
    const browser = await goTo(page, `${TEST_SITE}/customers`);
    await browser.getByRole("button", { name: "Reload" }).click(); // The list was already open.
    await browser.getByRole("alert").getByText("Cannot read properties of null (reading 'slice')").waitFor();
    await ticketStaysOpen(page, "mission-3");
  });
  await step("Mission 3: with \"Never\" for an empty date, the page shows both columns for everybody", async () => {
    await openFile(page, LIST);
    await typeOver(page, "any", "string | null");
    await typeOver(page, "text.slice(0, 10);", "text ? text.slice(0, 10) : \"Never\";");
    await studio.getByText("No errors in the code").waitFor();
    assert.match(await commitAndPush(page, "TP-1051: Some customers were never contacted"), /^Pushed 1 commit/);
    await buildLog(page, "TP-1051: Some customers were never contacted", "Passed");
    const browser = await openTool(page, "Browser");
    await browser.getByRole("button", { name: "Reload" }).click();
    await bankPage(page).getByRole("columnheader", { name: "Last contacted" }).waitFor();
    const cells = async (name: string) => (await rowOf(name).getByRole("cell").allInnerTexts()).join(" | ");
    assert.equal((await bankPage(page).getByRole("columnheader").allInnerTexts()).join(" | "), "Name | City | Customer since | Last contacted | Branch");
    assert.equal(await cells("Walter Lindqvist"), "Walter Lindqvist | Harlow Falls | 2003 | 2015-10-28 | Main Street");
    assert.equal(await cells("Harold Nyberg"), "Harold Nyberg | Cedar Notch | 1987 | Never | Grain Exchange");
  });
  await step("Mission 3: the last ticket closes, and the player can go home early (DAY-10)", async () => {
    assert.equal(await page.getByRole("button", { name: "Go home" }).count(), 0);
    await closeTicket(page, "mission-3");
    const { clock, missions } = await state(page);
    assert.ok(clock.minutes < 17 * 60 && Object.values(missions).every(({ status }) => status === "closed"));
    await page.getByRole("button", { name: "Go home" }).click();
    const question = page.getByRole("region", { name: "Go home" });
    await question.getByText("Every ticket is closed.").waitFor();
    await question.getByRole("button", { name: "Go home" }).click();
    const { story, clock: next } = await state(page);
    assert.deepEqual([story.stage, story.stayedLate, next.day], ["final-standup", false, "wednesday"]);
  });
}

await Promise.all([
  visitor("mission-2", ["mission-1"], playMission2),
  visitor("mission-3", ["mission-1", "mission-2"], playMission3),
]);

await site.close();
finish();
