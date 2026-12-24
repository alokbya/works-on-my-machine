// Uses the computer inside the game like a person does: with clicks, keys and the real code editor.

import type { Locator, Page } from "playwright-core";

/** Waits longer than a build in Build Mule takes: about one story minute, or ten seconds. */
export const BUILD_MS = 40_000;

/** Opens a window from the task bar, and returns it. */
export async function openTool(page: Page, name: string): Promise<Locator> {
  await page.getByRole("navigation", { name: "Task bar" }).getByRole("button", { name }).click();
  const window = page.getByRole("region", { name, exact: true });
  await window.waitFor();
  return window;
}

/** Opens a file in Lanternworks Studio, and puts the cursor into its text. */
export async function openFile(page: Page, path: string): Promise<Locator> {
  const studio = await openTool(page, "Lanternworks Studio");
  await studio.getByRole("tab", { name: "Files" }).click();
  await studio.getByRole("navigation", { name: "Files" }).getByRole("button", { name: path.replace("tests/", "") }).click();
  await studio.getByRole("tab", { name: path.replace("tests/", ""), selected: true }).waitFor();
  await studio.locator(".monaco-editor .view-lines").click({ position: { x: 5, y: 30 } });
  return studio;
}

/** Replaces the whole text of a file. */
export async function replaceFile(page: Page, path: string, text: string): Promise<void> {
  await openFile(page, path);
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(text);
  await page.waitForFunction(
    async ([name, wanted]) => (await window.game!.services.repository.workingFiles())[name!] === wanted,
    [path, text],
  );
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
