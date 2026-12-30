// Uses the computer inside the game like a person does: with clicks, keys and the real code editor.

import assert from "node:assert/strict";
import type { Locator, Page } from "playwright-core";
import type { MissionId } from "../src/shared/missions.ts";

/** Waits longer than a build in Build Mule takes: about one story minute, or ten seconds. */
export const BUILD_MS = 40_000;

// Monaco uses native shortcuts, even inside the bank's fictional operating system.
export const MAC = process.platform === "darwin";
export const DOCUMENT_START = MAC ? "Meta+ArrowUp" : "Control+Home";
export const DOCUMENT_END = MAC ? "Meta+ArrowDown" : "Control+End";

/** Opens a window from the start menu, or brings it to the front from the task bar. Returns it. */
export async function openTool(page: Page, name: string): Promise<Locator> {
  const window = page.getByRole("region", { name, exact: true }).first(); // What is inside may have the same name.
  const button = page.getByRole("list", { name: "Open windows" }).getByRole("button", { name, exact: true });
  if (await button.count() === 0) {
    await page.getByRole("button", { name: "Fenestra", exact: true }).click();
    await page.getByRole("navigation", { name: "Applications" }).getByRole("button", { name, exact: true }).click();
  } else if (await button.getAttribute("aria-pressed") === "false") { // Otherwise the click would put the window away.
    await button.click();
  }
  await window.waitFor();
  return window;
}

export async function clickIntoCode(studio: Locator): Promise<void> {
  await studio.locator(".monaco-editor").first().click({ position: { x: 300, y: 40 } });
}

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Opens the folders above a file in Studio's list. */
export async function seeFile(studio: Locator, path: string): Promise<void> {
  const names = path.split("/");
  for (let depth = 1; depth < names.length; depth++) {
    const folder = studio.getByRole("navigation", { name: "Files" }).getByTitle(names.slice(0, depth).join("/"), { exact: true });
    if (await folder.getAttribute("aria-expanded") === "false") {
      await folder.click();
    }
  }
}

/** Opens a file in Lanternworks Studio, and puts the cursor into its text. */
export async function openFile(page: Page, path: string): Promise<Locator> {
  const studio = await openTool(page, "Lanternworks Studio");
  await studio.getByRole("tab", { name: "Files" }).click();
  await seeFile(studio, path);
  await studio.getByRole("navigation", { name: "Files" }).getByTitle(path, { exact: true }).click();
  await studio.getByRole("tab", { name: fileName(path), selected: true }).waitFor();
  await clickIntoCode(studio);
  return studio;
}

/** Replaces the whole text of a file by pasting. Typing would add spaces, because the editor indents by itself. */
export async function replaceFile(page: Page, path: string, text: string): Promise<void> {
  await openFile(page, path);
  await page.keyboard.press("ControlOrMeta+a");
  await page.evaluate((pasted) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", pasted);
    document.activeElement!.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, text);
  const now = await page.evaluate(async (name) => (await window.game!.services.repository.workingFiles())[name], path);
  assert.equal(now, text);
}

/**
 * Commits everything and pushes it, on a new branch where the player is on master or on a branch that is merged (PC-11).
 * On a day without branches, it goes to master. Returns what Git said last.
 */
export async function commitAndPush(page: Page, message: string): Promise<string> {
  const studio = await openTool(page, "Lanternworks Studio");
  await studio.getByRole("tab", { name: "Git" }).click();
  if (await studio.getByRole("button", { name: "Branch master, show all" }).or(studio.getByText("The next change gets a new branch.")).first().isVisible()) {
    await studio.getByRole("button", { name: "New branch" }).click();
    await studio.getByRole("button", { name: "Create", exact: true }).click();
    await studio.getByText(/^You are on .+ now, a new branch\./).waitFor();
  }
  await studio.getByLabel("Commit message").fill(message);
  await studio.getByRole("button", { name: "Commit", exact: true }).click();
  await studio.getByText(/^Committed [0-9a-f]{7}/).waitFor();
  await studio.getByRole("button", { name: /^Push/ }).click();
  const answer = studio.getByText(/^Pushed|refused your push/);
  return await answer.textContent() ?? "";
}

/** Goes from Studio to the page of the branch's pull request, which the push has opened. Returns the Browser. */
export async function openRequest(page: Page): Promise<Locator> {
  const studio = await openTool(page, "Lanternworks Studio");
  await studio.getByRole("tab", { name: "Git" }).click();
  await studio.getByRole("button", { name: /^Show pull request/ }).click();
  const browser = page.getByRole("region", { name: "Browser", exact: true }).first();
  await browser.getByRole("region", { name: "Before the merge" }).waitFor();
  return browser;
}

/** Waits until a merged pull request has closed its ticket. */
export const ticketCloses = (page: Page, mission: MissionId) =>
  page.waitForFunction((id) => window.game!.getState().missions[id].status === "closed", mission, { timeout: BUILD_MS });

/** The comment in which Marcus asks for a change, while nobody has answered it. */
export const askedInBrowser = (browser: Locator): Locator =>
  browser.getByRole("list", { name: "Comments" }).getByRole("listitem").filter({ hasText: "Asks for a change" }).filter({ has: browser.page().getByRole("button") });

/**
 * Merges the pull request in the Browser as soon as Build Mule and Marcus are done, and waits for the test site. If Marcus
 * asks for a change first, the player leaves everything as it is. The second reason is always a fair one.
 */
export async function mergeAndDeploy(browser: Locator): Promise<void> {
  const merge = browser.getByRole("button", { name: "Merge into master", disabled: false });
  const reason = askedInBrowser(browser).getByRole("button").nth(1);
  await merge.or(reason).first().waitFor({ timeout: BUILD_MS });
  if (await reason.isVisible()) {
    await reason.click();
  }
  await merge.click({ timeout: BUILD_MS });
  await browser.getByRole("region", { name: "After the merge" }).getByText(/^Build #\d+ is on the test site\.$/).waitFor({ timeout: BUILD_MS });
}

/** Runs `hitch show` until it says this about the pull request of the current branch. Returns everything that it says. */
export async function showInRash(page: Page, until: RegExp): Promise<string> {
  const end = Date.now() + BUILD_MS;
  for (;;) {
    const shown = await runInRash(page, "hitch show");
    if (until.test(shown)) {
      return shown;
    }
    assert.ok(Date.now() < end, shown);
    await page.waitForTimeout(500);
  }
}

/** The same as mergeAndDeploy with the commands of Rash. Returns what `hitch merge` said. */
export async function mergeInRash(page: Page): Promise<string> {
  if ((await showInRash(page, /Ready: hitch merge|Marcus asks for a change\. Push one/)).includes("Marcus asks for a change")) {
    await runInRash(page, "hitch reply 2");
    await showInRash(page, /Ready: hitch merge/);
  }
  return runInRash(page, "hitch merge");
}

/** Runs a line in Rash, and returns what it printed. Fails if the line did, or if it did not and should have. */
export async function runInRash(page: Page, line: string, should: "work" | "fail" = "work"): Promise<string> {
  const rash = await openTool(page, "Rash");
  const input = rash.getByLabel("Command");
  await input.waitFor();
  const before = await rash.getByRole("log").locator("pre").count();
  await input.fill(`${line} && echo "It worked." || echo "It failed."`);
  await input.press("Enter");
  await page.waitForFunction((count) => document.querySelectorAll('[aria-label="Terminal output"] pre').length > count, before, { timeout: BUILD_MS });
  const text = await rash.getByRole("log").locator("pre").last().innerText();
  assert.match(text, should === "work" ? /\nIt worked\.\s*$/ : /^It failed\.$/m, line);
  return text;
}
