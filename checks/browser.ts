// Plays the built empty game in a real browser: it loads, runs its clock, pauses, saves, and comes back after a reload.
//   npm run check -- website
// The groups run at the same time, each as a separate visitor.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { REAL_MS_PER_STORY_MINUTE } from "../src/shared/time.ts";
import { openSite } from "./browser-page.ts";
import { findBrands } from "./content-text.ts";
import { createReport } from "./report.ts";

const { check, finish } = createReport();
const site = await openSite("dist");

const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const clock = (page: Page) => page.getByTestId("clock").textContent();
const place = (page: Page) => page.getByTestId("place").textContent();
const passMinutes = (page: Page, minutes: number) => page.clock.runFor(minutes * REAL_MS_PER_STORY_MINUTE);
const windowIsOpen = (page: Page, name: string) => page.getByRole("region", { name, exact: true }).isVisible();

async function startWork(page: Page): Promise<void> {
  await click(page, "Arrive at the desk");
  await click(page, "Sign as Alex");
  await click(page, "Introduce yourself");
}

/** Reloads and waits until the game is back. */
async function reload(page: Page): Promise<void> {
  await page.reload();
  await page.getByTestId("clock").waitFor();
}

async function group(name: string, action: (page: Page, visit: Awaited<ReturnType<typeof site.visit>>) => Promise<void>): Promise<void> {
  const visit = await site.visit();
  visit.page.setDefaultTimeout(10_000);
  try {
    await action(visit.page, visit);
  } catch (error) {
    await check(`${name}: stopped early`, () => { throw error; });
  }
  await check(`${name}: no errors, blocked files or requests to other sites`, () => assert.deepEqual(visit.problems, []));
  await visit.page.context().close();
}

await Promise.all([
  group("Real time", async (page) => {
    await page.goto(site.url);
    await startWork(page);
    await check("The clock starts at 9:00 am and shows 9:01 after ten real seconds", async () => {
      assert.equal(await clock(page), "Tuesday, 9:00 am");
      await page.getByText("9:01 am").waitFor({ timeout: 13_000 });
    });
    await check("No real brand is on the screen", async () => {
      assert.deepEqual(findBrands(await page.locator("body").innerText()), []);
    });
  }),

  group("A whole day", async (page) => {
    await page.clock.install();
    await page.goto(site.url);
    await startWork(page);
    await passMinutes(page, 95);
    await check("After a reload, the player is at the same place, time and tool", async () => {
      await click(page, "Go to the desk");
      await click(page, "Rowkeeper");
      await reload(page);
      assert.equal(await clock(page), "Tuesday, 10:35 am");
      assert.equal(await place(page), "desk");
      assert.ok(await windowIsOpen(page, "Rowkeeper"));
    });
    await check("Pause stops the clock, also after a reload", async () => {
      await click(page, "Pause");
      await passMinutes(page, 30);
      await reload(page);
      await passMinutes(page, 30);
      assert.equal(await clock(page), "Tuesday, 10:35 am");
      await click(page, "Continue");
      await passMinutes(page, 5);
      assert.equal(await clock(page), "Tuesday, 10:40 am");
    });
    await check("The phone stays in the player's hand after a reload", async () => {
      await click(page, "Go to the bathroom");
      await click(page, "Take out the phone");
      await reload(page);
      assert.ok(await windowIsOpen(page, "Pigeon Commute"));
      await click(page, "Put the phone away");
    });
    await check("At 5 pm the player can stay late, and later leave for the next morning", async () => {
      await passMinutes(page, 400);
      assert.equal(await clock(page), "Tuesday, 5:00 pm");
      await click(page, "Stay late");
      await passMinutes(page, 20);
      assert.equal(await clock(page), "Tuesday, 5:20 pm");
      await click(page, "Leave");
      await reload(page);
      assert.equal(await clock(page), "Wednesday, 9:00 am");
    });
  }),

  group("Saving", async (page) => {
    await page.goto(site.url);
    await startWork(page);
    await check("A reload right after a click loses nothing, ten times in a row", async () => {
      for (let round = 0; round < 5; round++) {
        for (const [button, expected] of [["Get coffee", "coffee-machine"], ["Walk past the windows", "window-loop"]] as const) {
          await click(page, button);
          await reload(page);
          assert.equal(await place(page), expected);
        }
      }
    });
    await check("A second tab waits, and takes over when the first one closes", async () => {
      const second = await page.context().newPage();
      await second.goto(site.url);
      await second.getByText("The game is open in another tab").waitFor();
      await page.goto("about:blank");
      await second.getByTestId("place").waitFor();
      assert.equal(await place(second), "window-loop");
      await second.close();
      await page.goto(site.url);
    });
    await check("A new day starts from the beginning", async () => {
      page.once("dialog", (dialog) => void dialog.accept());
      await click(page, "Start a new day");
      await page.getByRole("button", { name: "Arrive at the desk" }).waitFor();
      await reload(page);
      assert.equal(await place(page), "outside");
    });
    await check("A save from a different version is not opened or deleted without asking", async () => {
      await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
      await page.goto(`${site.url}react-preview-frame.js`); // The same site without the running game.
      await page.evaluate(() => new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open("works-on-my-machine", 1);
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const transaction = opening.result.transaction("saves", "readwrite");
          transaction.objectStore("saves").put({ format: 0 }, "current");
          transaction.oncomplete = () => {
            opening.result.close();
            resolve();
          };
        };
      }));
      await page.goto(site.url);
      await page.getByText("comes from a different version").waitFor();
      await click(page, "Delete it and start a new day");
      await page.getByRole("button", { name: "Arrive at the desk" }).waitFor();
    });
  }),

  group("No storage", async (page) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => { throw new DOMException("Storage is off.", "SecurityError"); };
    });
    await page.goto(site.url);
    await check("The game runs without storage and says that it does not save", async () => {
      await startWork(page);
      await page.getByText("Your browser is not saving the game").waitFor();
    });
  }),
]);

await site.close();
finish();
