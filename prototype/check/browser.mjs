// Starts the installed Chrome (or the browser named in PROTOTYPE_BROWSER, such as "msedge") without a window.
import { chromium } from "playwright-core";

export function launchBrowser() {
  return chromium.launch({ channel: process.env.PROTOTYPE_BROWSER ?? "chrome", headless: true });
}

/** Opens the page and waits until the compiler is ready. Returns the startup measurements. */
export async function openPrototype(page, url) {
  await page.goto(url);
  return waitUntilReady(page);
}

export async function waitUntilReady(page) {
  await page.waitForFunction(
    () => /^(ready|failed)/.test(document.getElementById("status").textContent)
      && !document.getElementById("build").disabled,
    undefined,
    { timeout: 20_000, polling: 50 },
  );
  const status = await page.textContent("#status");
  if (status !== "ready") {
    throw new Error(`The compiler did not start: ${status}`);
  }
  return JSON.parse(await page.getAttribute("#startup", "data-json"));
}

export async function chooseVersion(page, missionId, versionId) {
  await page.selectOption("#mission", missionId);
  await page.selectOption("#version", versionId);
}

/** Presses "Build and test" and returns the result with the text that the page shows. */
export async function build(page) {
  await page.click("#build");
  await page.waitForFunction(() => document.getElementById("outcome").dataset.json, undefined, {
    timeout: 20_000,
    polling: 50,
  });
  const result = JSON.parse(await page.getAttribute("#outcome", "data-json"));
  return { ...result, text: await page.textContent("#messages") };
}
