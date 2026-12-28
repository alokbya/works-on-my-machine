// Plays the missions in Chrome like a person: from the open ticket to the closed one, with clicks and keys, and with the
// mistakes that the missions expect. Missions 2 and 3 have a visitor each, who starts at the end of the mission before.
// A third visitor plays a whole day with missions 4, 5 and 6, and then gets a new day with tickets that are new to them.
// Two more play mission 7 (package-ticket.ts), after missions 1 and 2, and after 4 and 5.
// Mission 1 is played in src/computer/browser-check.ts. Two more visitors run everything that Marcus pastes (PPL-6), and
// read what he asks about a change (PPL-7).
//   npm run check -- missions

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { FIRST_MISSIONS, MISSION_IDS, type MissionId } from "../src/shared/missions.ts";
import * as marcus from "../src/people-and-time/words/commands.ts";
import { readMission } from "../src/shared/formats/mission.ts";
import { TEST_SITE } from "../src/shared/state.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../src/shared/time.ts";
import { filesOfAnswer, filesWithAnswer } from "./answers.ts";
import { openSite } from "./browser-page.ts";
import { readContent } from "./files.ts";
import { BANK } from "./bank-files.ts";
import { type Hands, playPackageInRash, playPackageInStudio } from "./package-ticket.ts";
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

interface Day {
  readonly today?: readonly MissionId[];
  /** These are finished through the same buttons, with one push for all of them. */
  readonly finished?: readonly MissionId[];
}

/** A new game, played from the first mission that is not finished. */
async function visitor(first: MissionId, play: (page: Page) => Promise<void>, { today, finished = [] }: Day): Promise<void> {
  const { page, problems } = await site.visit({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(30_000);
  try {
    if (today) {
      await page.addInitScript((ids) => { window.todaysMissions ??= ids; }, today);
    }
    await page.goto(site.url);
    await waitForGame(page);
    await keepDianeAway(page);
    await startWork(page);
    await send(page, { type: "player/moved-to", place: "desk" });
    await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
    if (finished.length > 0) {
      for (const [path, text] of finished.flatMap((mission) => Object.entries(filesOfAnswer(content, mission, "fix")))) {
        if (await file(page, path) !== text) {
          await replaceFile(page, path, text);
        }
      }
      assert.match(await commitAndPush(page, "Everything before this mission"), /^Pushed 1 commit/);
      await page.waitForFunction((id) => window.game!.getState().missions[id].solved, finished.at(-1)!, { timeout: BUILD_MS });
      for (const mission of finished) {
        await closeTicket(page, mission);
      }
    }

    assert.equal((await state(page)).missions[first].status, "open");
    const started = performance.now();
    await play(page);
    const minutes = (performance.now() - started) / REAL_MS_PER_STORY_MINUTE;
    console.log(`      The day from ${first} takes ${minutes.toFixed(1)} story minutes without any time to read or think`);
  } catch (error) {
    await page.screenshot({ path: `dist-checks/missions-${first}-${play.name}-failed.png` }).catch(() => {});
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
    assert.ok(clock.minutes < 17 * 60 && FIRST_MISSIONS.every((id) => missions[id].status === "closed"));
    await page.getByRole("button", { name: "Go home" }).click();
    const question = page.getByRole("region", { name: "Go home" });
    await question.getByText("Every ticket is closed.").waitFor();
    await question.getByRole("button", { name: "Go home" }).click();
    const { story, clock: next } = await state(page);
    assert.deepEqual([story.stage, story.stayedLate, next.day], ["final-standup", false, "wednesday"]);
  });
}

const REPORT = "src/CustomerLookup.Core/Branches/BranchReport.cs";
const MONTHS = "src/CustomerLookup.Data/MonthRepository.cs";
const INTEREST = "src/CustomerLookup.Core/Certificates/Interest.cs";

/** Pastes over a piece of a file. */
async function pasteOver(page: Page, path: string, old: string, text: string): Promise<void> {
  await openFile(page, path);
  await find(page, old);
  await paste(page, text);
  await page.getByRole("region", { name: "Lanternworks Studio", exact: true }).getByText("No errors in the code").waitFor();
}

async function openTicketLink(page: Page, title: string, link: string, shown: string): Promise<void> {
  const tickets = await openTool(page, "Tickets");
  await tickets.getByRole("heading", { name: title }).waitFor();
  await tickets.getByRole("link", { name: link }).click();
  await bankPage(page).getByText(shown).first().waitFor();
}

async function pushAndLook(page: Page, message: string, path: string, shown: string): Promise<void> {
  assert.match(await commitAndPush(page, message), /^Pushed 1 commit/);
  await buildLog(page, message, "Passed");
  const browser = await goTo(page, `${TEST_SITE}${path}`);
  await browser.getByRole("button", { name: "Reload" }).click();
  await bankPage(page).getByText(shown).first().waitFor();
}

const nextIsOpen = async (page: Page, mission: MissionId) => assert.equal((await state(page)).missions[mission].status, "open");

async function playNewerDay(page: Page): Promise<void> {
  const studio = page.getByRole("region", { name: "Lanternworks Studio", exact: true });
  const shares = async () => (await bankPage(page).getByRole("row").allInnerTexts()).slice(1).map((row) => row.split("\t").at(-1));

  await step("Mission 4: Build Mule was red in the morning, and the ticket opens a page of zeros", async () => {
    const mule = await openTool(page, "Build Mule");
    await mule.getByRole("navigation", { name: "Builds" }).getByRole("button", { name: "TP-1043" }).getByText("Tests failed", { exact: true }).waitFor();
    await openTicketLink(page, "Every branch has 0% of the customers", "branches", "Depot Road");
    assert.deepEqual(await shares(), ["0%", "0%", "0%"]);
    assert.equal((await state(page)).missions["mission-4"].problemSeen, true);
  });
  await step("Mission 4: the popular answer changes nothing, multiplying first comes out too low, and Gwen's test says so", async () => {
    await pasteOver(page, REPORT, "customers / allCustomers * 100", "(decimal)(customers / allCustomers) * 100");
    await runTests(page, "Tests failed");
    await studio.getByText('Expected: "42%"  But was: "0%"').first().waitFor();
    await pasteOver(page, REPORT, "(decimal)(customers / allCustomers) * 100", "customers * 100 / allCustomers");
    await runTests(page, "Tests failed");
    await studio.getByText('Expected: "42%"  But was: "41%"').first().waitFor();
  });
  await step("Mission 4: with a decimal the page adds up, and the next ticket arrives", async () => {
    await pasteOver(page, REPORT, "customers * 100 / allCustomers", "(decimal)customers / allCustomers * 100");
    await runTests(page, "All tests passed");
    await pushAndLook(page, "TP-1043: Divide decimals", "/branches", "42%");
    assert.deepEqual(await shares(), ["25%", "33%", "42%"]);
    await closeTicket(page, "mission-4");
    await nextIsOpen(page, "mission-5");
  });

  await step("Mission 5: the page counts five customers, and Rowkeeper runs the same query", async () => {
    await openTicketLink(page, "The month page leaves out customers", "all customers in October 2015", "Customers on this page: 5");
    const rowkeeper = await openTool(page, "Rowkeeper");
    const query = (join: string) => `SELECT c.id, c.name, SUM(t.amount_cents) AS total_cents FROM customers c ${join} GROUP BY c.id, c.name ORDER BY c.name`;
    for (const [join, harold] of [
      ["LEFT JOIN transactions t ON t.customer_id = c.id WHERE t.posted_at >= '2015-10-01' AND t.posted_at < '2015-11-01'", 0],
      ["LEFT JOIN transactions t ON t.customer_id = c.id AND t.posted_at >= '2015-10-01' AND t.posted_at < '2015-11-01'", 1],
    ] as const) {
      await rowkeeper.getByLabel("SQL").fill(query(join));
      await rowkeeper.getByRole("button", { name: "Run query" }).click();
      await rowkeeper.getByRole("cell", { name: "178810" }).waitFor();
      await page.waitForFunction((count) => [...document.querySelectorAll("td")].filter(({ textContent }) => textContent === "Harold Nyberg").length === count, harold);
    }
  });
  await step("Mission 5: the tests pass with the mistake, and crash for an empty sum", async () => {
    await runTests(page, "All tests passed");
    await ticketStaysOpen(page, "mission-5");
    await pasteOver(page, MONTHS, "            JOIN transactions", "            LEFT JOIN transactions");
    await pasteOver(page, MONTHS, "WHERE t.posted_at", "AND t.posted_at");
    await runTests(page, "Tests failed");
    await studio.getByText("Column 'total_cents' is NULL in this row.").first().waitFor();
  });
  await step("Mission 5: every customer is there, in every month, and the last ticket arrives", async () => {
    await pasteOver(page, MONTHS, "SUM(t.amount_cents)", "COALESCE(SUM(t.amount_cents), 0)");
    await runTests(page, "All tests passed");
    await pushAndLook(page, "TP-1048: Keep customers without transactions", "/months/2015-10", "Customers on this page: 12");
    await goTo(page, `${TEST_SITE}/months/2015-09`);
    await bankPage(page).getByText("All customers in September 2015").waitFor();
    await bankPage(page).getByText("Customers on this page: 12").waitFor();
    await closeTicket(page, "mission-5");
    await nextIsOpen(page, "mission-6");
  });

  await step("Mission 6: half of the fix makes the total better but not right, and the ticket stays open", async () => {
    await openTicketLink(page, "Interest on certificates is four cents short", "certificates", "$90.80");
    await pasteOver(page, INTEREST, "Math.Round(interest, 2)", "Math.Round(interest, 2, MidpointRounding.AwayFromZero)");
    await pushAndLook(page, "TP-1053: Round half a cent up", "/certificates", "$90.81");
    await ticketStaysOpen(page, "mission-6");
  });
  await step("Mission 6: the two kinds of numbers do not mix, and with decimals the total is right", async () => {
    await openFile(page, INTEREST);
    await find(page, "(double)certificate.Amount * certificate.YearlyRate");
    await paste(page, "certificate.Amount * certificate.YearlyRate");
    await studio.getByRole("tab", { name: /^Problems/ }).click();
    await studio.getByText("Operator '*' cannot be applied to operands of type 'decimal' and 'double'").first().waitFor();
    await pasteOver(page, INTEREST, "* certificate.YearlyRate", "* (decimal)certificate.YearlyRate");
    await pasteOver(page, INTEREST, "(decimal)Math.Round", "Math.Round");
    await runTests(page, "All tests passed");
    await pushAndLook(page, "TP-1053: Calculate with decimals", "/certificates", "$90.84");
    await closeTicket(page, "mission-6");
  });

  await step("The next day has three tickets that the player has not had, and nothing on the screen says how hard one is", async () => {
    assert.ok(!/difficulty|level [123]|\b(easy|medium|hard)\b/i.test(await (await openTool(page, "Tickets")).innerText()));
    await page.addInitScript(() => { window.todaysMissions = "by chance"; });
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("button", { name: "Start a new day" }).click();
    await page.waitForFunction(() => window.game?.getState().story.stage === "commute");
    const { today, missions } = await state(page);
    assert.deepEqual(today.slice(0, 2), ["mission-1", "mission-2"]);
    assert.ok(today.length === 3 && ["mission-3", "mission-7"].includes(today[2]!), today.join());
    assert.ok(Object.values(missions).every(({ status }) => status === "waiting"));
    await page.reload();
    await waitForGame(page);
    assert.deepEqual((await state(page)).today, today);
  });
}

/** Runs a line in Rash, and returns what it printed. Fails if the line did. */
async function runInRash(page: Page, line: string): Promise<string> {
  const rash = await openTool(page, "Rash");
  const input = rash.getByLabel("Command");
  await input.waitFor();
  const before = await rash.getByRole("log").locator("pre").count();
  await input.fill(`${line} && echo "It worked."`);
  await input.press("Enter");
  await page.waitForFunction((count) => document.querySelectorAll('[aria-label="Terminal output"] pre').length > count, before, { timeout: BUILD_MS });
  const text = await rash.getByRole("log").locator("pre").last().innerText();
  assert.match(text, /\nIt worked\.\s*$/, line);
  return text;
}

const hands: Hands = { step, goTo, find, paste, runTests, buildLog, closeTicket, ticketStaysOpen, runInRash };
const playMission7 = (page: Page) => playPackageInStudio(page, hands);
const playMission7InRash = (page: Page) => playPackageInRash(page, hands);

async function playCommands(page: Page): Promise<void> {
  const rash = await openTool(page, "Rash");
  const input = rash.getByLabel("Command");
  const run = (line: string) => runInRash(page, line);
  await step("Everything that Marcus pastes works exactly as it is", async () => {
    const general = Object.values(marcus.general).flat().flatMap((entry) => entry === "ticket" ? [] : [entry[1]]);
    const commands = [...new Set([...general, ...MISSION_IDS.flatMap((id) => readMission(content, id).commands ?? [])].map(({ command }) => command))];
    assert.ok(commands.length >= 12);
    for (const command of commands) {
      const text = await run(command);
      assert.ok(command.startsWith("git diff") || text.split("\n").length > 4, `${command} prints nothing`);
    }
  });
  await step("Build skips what has not changed, and the rebuild target shows the old warning again", async () => {
    const tests = "mule tests/CustomerLookup.Tests/CustomerLookup.Tests.csproj";
    const build = await run(`${tests} /t:Build /p:Configuration=Release /v:minimal`);
    assert.match(build, /CustomerLookup\.Data: nothing has changed, skipped/);
    assert.match(build, /0 errors, 0 warnings/);
    const rebuild = await run(`${tests} /t:Rebuild /p:Configuration=Release /v:minimal`);
    assert.match(rebuild, /CustomerLookup\.Server -> src\/CustomerLookup\.Server\/bin\/Release\/CustomerLookup\.Server\.exe/);
    assert.match(rebuild, /AssemblyInfo\.cs\(3,10\): warning CS1030: #warning: 'The version is still written by hand/);
    assert.match(rebuild, /0 errors, 1 warning/);
    assert.match(await run("ls src/CustomerLookup.Data/bin/Release && git status"), /CustomerLookup\.Data\.dll[^]+nothing to commit/);
  });
  await step("A command goes from Marcus's message into Rash, and works there", async () => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await (await openTool(page, "Tickets")).getByRole("link", { name: "Walter Lindqvist" }).click();
    await page.getByRole("region", { name: "Browser", exact: true }).getByText("Nullable object must have a value").first().waitFor();
    const chat = await openTool(page, "Deskside");
    await chat.getByRole("navigation").getByRole("button", { name: /Marcus/ }).click();
    await chat.getByRole("button", { name: "Is there a command for that?" }).click();
    await chat.getByRole("button", { name: "Copy" }).click({ timeout: 4 * REAL_MS_PER_STORY_MINUTE });
    await openTool(page, "Rash");
    await input.click();
    await page.keyboard.press("Control+v");
    await page.keyboard.press("Enter");
    await rash.getByRole("log").locator("pre").last().getByText("Savings").waitFor();
  });
}

/** Lets story minutes pass, in steps as short as the game's own. */
const letPass = (page: Page, minutes: number) => page.evaluate((ms) => {
  for (let passed = 0; passed < ms; passed += 1000) {
    (window.game as unknown as { advance(ms: number): void }).advance(1000);
  }
}, minutes * REAL_MS_PER_STORY_MINUTE);

/** A fix that is right, with a method in the repository that only a test needs: the owner's own example. */
async function playReview(page: Page): Promise<void> {
  const chat = page.getByRole("region", { name: "Deskside", exact: true });
  /** Lets time pass until Marcus has written something. Reading a change takes real time, however fast the clock runs. */
  async function readMarcus(text: string | RegExp): Promise<void> {
    await openTool(page, "Deskside");
    await chat.getByRole("navigation").getByRole("button", { name: /Marcus/ }).click();
    const message = chat.getByText(text).first();
    for (let minute = 0; minute < 40 && !await message.isVisible(); minute++) {
      await letPass(page, 1);
      await page.waitForTimeout(200);
    }
    await message.waitFor({ timeout: 1000 });
  }
  async function push(message: string, files: Readonly<Record<string, string>>): Promise<void> {
    for (const [path, text] of Object.entries(files)) {
      await replaceFile(page, path, text);
    }
    const reviewed = page.evaluate((limit) => new Promise<void>((resolve, reject) => {
      setTimeout(() => reject(new Error("Nobody read the change")), limit);
      let pushed = "";
      const stop = window.game!.listen((event) => {
        if (event.type === "code/pushed") {
          pushed = event.commit;
        } else if (event.type === "code/reviewed" && window.game!.getState().computer.deployed === pushed) {
          stop();
          resolve();
        }
      });
    }), 2 * BUILD_MS);
    if (/refused/.test(await commitAndPush(page, message))) {
      const studio = await openTool(page, "Lanternworks Studio"); // Sam was faster.
      await studio.getByRole("button", { name: "Pull", exact: true }).click();
      await studio.getByText(/^Pulled 1 commit by Sam Whitfield, and merged/).waitFor();
      await studio.getByRole("button", { name: /^Push/ }).click();
    }
    await reviewed;
  }
  await step("Marcus reads the change for the first ticket, and has no questions", async () => {
    await readMarcus(/TP-1042.*(no questions|No questions|Still nothing)/);
  });
  const before = await file(page, BANK.transactionRepository);
  const withInterface = "src/CustomerLookup.Core/Statements/ITransactionRepository.cs";
  const interfaceBefore = await file(page, withInterface);
  const fix = answer("mission-2", "fix", BANK.statement);
  const tests = answer("mission-2", "fix", BANK.statementTests);
  await step("He accepts a method that only a test calls and a case without a test, and asks about both", async () => {
    const { opinion: earlier } = (await state(page)).people;
    await push("TP-1047: Count the last day of the month", {
      [BANK.statement]: fix.replace("            var inMonth", "            if (monthEnd < monthStart)\n            {\n                return 0m;\n            }\n\n            var inMonth"),
      [withInterface]: interfaceBefore.replace(/( +)IList<Transaction> ForCustomer\(int customerId\);\n/, (line, indent: string) => `${line}\n${indent}IList<Transaction> InOctober(int customerId);\n`),
      [BANK.transactionRepository]: before.replace(/( +)public IList<Transaction> ForCustomer/, (line, indent: string) =>
        `${indent}public IList<Transaction> InOctober(int customerId)\n${indent}{\n${indent}    return ForCustomer(customerId).Where(transaction => transaction.PostedAt.Month == 10).ToList();\n${indent}}\n\n${line}`),
      [BANK.statementTests]: tests.replace(/( +)\[Test\]\n/, (line, indent: string) =>
        `${line}${indent}public void ThereAreTransactionsInOctober()\n${indent}{\n${indent}    Assert.AreEqual(true, new TransactionRepository(TestDatabase.Open()).InOctober(3).Count > 0);\n${indent}}\n\n${line}`),
    });
    await closeTicket(page, "mission-2");
    const { opinion } = (await state(page)).people;
    assert.ok(opinion > earlier, "A closed ticket is a closed ticket");
    await readMarcus(/TP-1047.*Two questions\./);
    await readMarcus("Who calls InOctober in TransactionRepository.cs, apart from the tests?");
    await readMarcus(/No test gets as far as line \d+ in Statement\.cs\. Is that on purpose\?/);
    await chat.getByRole("button", { name: "What would you do instead?" }).click();
    await readMarcus(/^I'd leave InOctober out of the bank's code\./);
    assert.equal((await state(page)).people.opinion, opinion);
  });
  await step("He notices when both are gone", async () => {
    await push("Leave out what only a test needed", { [BANK.statement]: fix, [withInterface]: interfaceBefore, [BANK.transactionRepository]: before, [BANK.statementTests]: tests });
    await readMarcus(/What I asked about is gone|You changed what I asked about/);
  });
}

await Promise.all([
  visitor("mission-1", playCommands, {}),
  visitor("mission-2", playReview, { finished: ["mission-1"] }),
  visitor("mission-2", playMission2, { finished: ["mission-1"] }),
  visitor("mission-3", playMission3, { finished: ["mission-1", "mission-2"] }),
  visitor("mission-4", playNewerDay, { today: ["mission-4", "mission-5", "mission-6"] }),
  visitor("mission-7", playMission7, { today: ["mission-1", "mission-2", "mission-7"], finished: ["mission-1", "mission-2"] }),
  visitor("mission-7", playMission7InRash, { today: ["mission-4", "mission-5", "mission-7"], finished: ["mission-4", "mission-5"] }),
]);

await site.close();
finish();
