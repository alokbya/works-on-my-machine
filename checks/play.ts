// Uses the computer inside the game like a person does: with clicks, keys and the real code editor.

import assert from "node:assert/strict";
import type { Locator, Page } from "playwright-core";

/** Waits longer than a build in Build Mule takes: about one story minute, or ten seconds. */
export const BUILD_MS = 40_000;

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
  await page.keyboard.press("Control+A");
  await page.evaluate((pasted) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", pasted);
    document.activeElement!.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, text);
  const now = await page.evaluate(async (name) => (await window.game!.services.repository.workingFiles())[name], path);
  assert.equal(now, text);
}

/** Commits everything and pushes it. Returns what Git said last. */
export async function commitAndPush(page: Page, message: string): Promise<string> {
  const studio = await openTool(page, "Lanternworks Studio");
  await studio.getByRole("tab", { name: "Git" }).click();
  await studio.getByLabel("Commit message").fill(message);
  await studio.getByRole("button", { name: "Commit", exact: true }).click();
  await studio.getByText(/^Committed [0-9a-f]{7}/).waitFor();
  await studio.getByRole("button", { name: /^Push/ }).click();
  const answer = studio.getByText(/^Pushed|refused your push/);
  return await answer.textContent() ?? "";
}
