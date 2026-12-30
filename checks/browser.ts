// Plays the empty game in a real browser: it loads, runs its clock, pauses, saves, and comes back after a reload.
//   npm run check -- website
// The groups run at the same time, each as a separate visitor.
//
// These checks touch no folder's own buttons, so they stay the same when a folder replaces its placeholders. What needs
// a player further into the day uses a build with `window.game`. Each folder checks its own screens in browser-check.ts.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import type { Page } from "playwright-core";
import { MISSION_IDS } from "../src/shared/missions.ts";
import { formatTime, REAL_MS_PER_STORY_MINUTE } from "../src/shared/time.ts";
import { filesOfAnswer, SOLUTION } from "./answers.ts";
import { openSite, withPlainOffice } from "./browser-page.ts";
import { findBrands } from "./content-text.ts";
import { readContent, readWebPages } from "./files.ts";
import { createReport } from "./report.ts";
import { send, startWork, state, waitForGame } from "./window-game.ts";

const { check, finish } = createReport();
const [website, withWindowGame] = await Promise.all([openSite("dist"), openSite("dist-checks/game")]);
/** For what does not depend on the 3D office. The real website and "Real time" show it, and src/office checks it. */
const withoutScene = withPlainOffice(withWindowGame);
const sceneIsThere = (page: Page) => page.locator('[data-scene="ready"] canvas').waitFor({ timeout: 60_000 });

const click = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const clock = (page: Page) => page.getByTestId("clock").textContent();
const passMinutes = (page: Page, minutes: number) => page.clock.runFor(minutes * REAL_MS_PER_STORY_MINUTE);

async function reload(page: Page): Promise<void> {
  await page.reload();
  await page.getByTestId("clock").waitFor();
}

async function group(name: string, site: typeof website, action: (page: Page) => Promise<void>): Promise<void> {
  const { page, problems } = await site.visit();
  page.setDefaultTimeout(10_000);
  try {
    await action(page);
  } catch (error) {
    await check(`${name}: stopped early`, () => { throw error; });
  }
  await check(`${name}: no errors, blocked files or requests to other sites`, () => assert.deepEqual(problems, []));
  await page.context().close();
}

await Promise.all([
  group("The website", website, async (page) => {
    await page.goto(website.url);
    await check("It opens on Tuesday at 9:00 am", async () => {
      assert.equal(await clock(page), "Tuesday, 9:00 am");
    });
    await check("The 3D office loads", () => sceneIsThere(page));
    await check("No real brand is on the screen", async () => {
      assert.deepEqual(findBrands(await page.locator("body").innerText()), []);
    });
    await check("It keeps what the player did after a reload", async () => {
      await click(page, "Pause");
      await reload(page);
      await page.getByRole("button", { name: "Continue", exact: true }).waitFor();
    });
    await check("A paused day upgrades once and keeps the original save", async () => {
      await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
      await page.goto(`${website.url}react-preview-frame.js`);
      // No game running on this page, so no autosave can race the old-format fixture.
      await page.evaluate(() => new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open("works-on-my-machine");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const transaction = opening.result.transaction("saves", "readwrite");
          const store = transaction.objectStore("saves");
          const reading = store.get("current");
          reading.onsuccess = () => {
            const day = reading.result;
            day.format = 1;
            delete day.state.desk;
            day.parts["people-and-time"].version = 2;
            delete day.parts["people-and-time"].state.report;
            store.put(day, "current");
          };
          transaction.oncomplete = () => { opening.result.close(); resolve(); };
          transaction.onabort = () => reject(transaction.error);
        };
      }));
      await page.goto(website.url);
      await page.getByRole("button", { name: "Continue", exact: true }).waitFor();
      await reload(page);
      await page.getByRole("button", { name: "Continue", exact: true }).waitFor();
      const versions = await page.evaluate(() => new Promise<number[]>((resolve, reject) => {
        const opening = indexedDB.open("works-on-my-machine");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const transaction = opening.result.transaction("saves");
          const store = transaction.objectStore("saves");
          const before = store.get("before-desk");
          const after = store.get("current");
          transaction.oncomplete = () => {
            opening.result.close();
            resolve([before.result?.format, after.result?.format, after.result?.parts["people-and-time"].version]);
          };
          transaction.onabort = () => reject(transaction.error);
        };
      }));
      assert.deepEqual(versions, [1, 2, 3]);
    });
    await check("It does not contain window.game", async () => {
      assert.equal(await page.evaluate(() => typeof window.game), "undefined");
    });
    await check("It does not contain the reference solutions", () => {
      const content = readContent();
      // What the player may read anyway, in the bank's code and in the invented web
      const known = [...Object.entries(content).filter(([path]) => !path.includes("/answers/")).map(([, text]) => text), ...Object.values(readWebPages())].join("\n");
      // The proof that the coworkers' pull requests do what they say stays at home, too.
      const proofs = Object.entries(content).filter(([path]) => /^coworker-requests\/[^/]+\/answers\//.test(path)).map(([, text]) => text);
      assert.ok(proofs.length > 0);
      const names = [...MISSION_IDS.flatMap((id) => Object.values(filesOfAnswer(content, id, SOLUTION))), ...proofs]
        .flatMap((text) => text.match(/\w{12,}/g) ?? []).filter((name) => !known.includes(name));
      assert.ok(names.length > 10, "The solutions have no names of their own, so this check cannot see them.");
      const built = readdirSync("dist", { recursive: true, encoding: "utf8" }).filter((path) => /\.(js|html)$/.test(path))
        .map((path) => readFileSync(`dist/${path}`, "utf8")).join("\n");
      assert.deepEqual(names.filter((name) => built.includes(name)), []);
    });
    await check("A second tab waits, and takes over when the first one closes", async () => {
      const second = await page.context().newPage();
      await second.goto(website.url);
      await second.getByText("The game is open in another tab").waitFor();
      await page.goto("about:blank");
      await second.getByRole("button", { name: "Continue", exact: true }).waitFor();
      await second.close();
      await page.goto(website.url);
      await page.getByTestId("clock").waitFor();
    });
    await check("A save from a different version is not opened or deleted without asking", async () => {
      await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
      await page.goto(`${website.url}react-preview-frame.js`); // The same site without the running game.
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
      await page.goto(website.url);
      await page.getByText("comes from a different version").waitFor();
      await click(page, "Delete it and start a new day");
      await page.getByRole("button", { name: "Pause", exact: true }).waitFor();
    });
  }),

  group("No storage", website, async (page) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => { throw new DOMException("Storage is off.", "SecurityError"); };
    });
    await page.goto(website.url);
    await check("The game runs without storage and says that it does not save", async () => {
      await page.getByText("Your browser is not saving the game").waitFor();
      await click(page, "Pause");
      await page.getByRole("button", { name: "Continue", exact: true }).waitFor();
    });
  }),

  group("Real time", withWindowGame, async (page) => {
    await page.goto(withWindowGame.url);
    await waitForGame(page);
    await sceneIsThere(page); // So that this is about slow pictures, and not about loading.
    await startWork(page);
    await check("The clock shows 9:01 after ten real seconds", async () => {
      assert.equal(await clock(page), "Tuesday, 9:00 am");
      await page.getByText("9:01 am").waitFor({ timeout: 13_000 });
    });
  }),

  group("A whole day", withoutScene, async (page) => {
    await page.clock.install();
    await page.goto(withWindowGame.url);
    await waitForGame(page);
    // The bank's code and database are ready. The clock stands still until the workday starts.
    await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
    await startWork(page);
    await check("After a reload, the player is at the same place, time and tool", async () => {
      await send(page, { type: "player/moved-to", place: "desk" }, { type: "computer/tool-opened", tool: "rowkeeper" });
      await passMinutes(page, 95.2); // A little more, because the clock moves in small steps.
      const started = Date.now();
      const before = await state(page);
      assert.ok(before.clock.minutes >= 10 * 60 + 35, `Only ${before.clock.minutes}`);
      await reload(page);
      const shown = await clock(page) ?? "";
      const after = await state(page);
      // The clock keeps running during the reload, which can take many seconds on a busy computer.
      const passed = (Date.now() - started) / REAL_MS_PER_STORY_MINUTE;
      const moved = after.clock.minutes - before.clock.minutes;
      assert.ok(moved > -0.8 && moved < passed + 0.1, `${before.clock.minutes} became ${after.clock.minutes} in ${passed} story minutes`);
      const possible = [after.clock.minutes, after.clock.minutes - 1].map((minutes) => `Tuesday, ${formatTime(minutes)}`);
      assert.ok(possible.includes(shown), `The clock shows ${shown} at ${after.clock.minutes}`);
      assert.equal(after.computer.openTool, "rowkeeper");
      const withoutTicks = ({ player, clock, computer }: typeof before) => [player, { ...clock, minutes: 0 }, computer];
      assert.deepEqual(withoutTicks(after), withoutTicks(before));
    });
    await check("Pause stops the clock, also after a reload", async () => {
      const minutes = async () => (await state(page)).clock.minutes;
      await click(page, "Pause");
      const paused = await minutes(); // On a busy computer, the click can come some seconds late.
      await passMinutes(page, 30);
      assert.equal(await minutes(), paused);
      await reload(page);
      await passMinutes(page, 30);
      assert.equal(await minutes(), paused);
      await click(page, "Continue");
      await passMinutes(page, 5);
      const passed = (await minutes()) - paused;
      assert.ok(passed > 4.9 && passed < 6, `${passed} minutes passed`);
    });
    await check("The phone stays in the player's hand after a reload", async () => {
      await send(page, { type: "player/moved-to", place: "bathroom-stall" }, { type: "player/picked-up", item: "phone" });
      await reload(page);
      assert.equal((await state(page)).player.holding, "phone");
      await send(page, { type: "player/put-down" });
    });
    await check("At 5 pm the player can stay late, and later leave for the next morning", async () => {
      await passMinutes(page, 400);
      assert.equal(await clock(page), "Tuesday, 5:00 pm");
      await send(page, { type: "story/stayed-late" });
      await passMinutes(page, 20.5);
      assert.equal(await clock(page), "Tuesday, 5:20 pm");
      await send(page, { type: "story/left-office" });
      await reload(page);
      assert.equal(await clock(page), "Wednesday, 9:00 am");
    });
  }),

  group("Saving", withoutScene, async (page) => {
    await page.goto(withWindowGame.url);
    await waitForGame(page);
    await startWork(page);
    await check("A reload right after a change loses nothing, ten times in a row", async () => {
      for (let round = 0; round < 5; round++) {
        for (const place of ["coffee-machine", "window-loop"] as const) {
          await send(page, { type: "player/moved-to", place });
          await reload(page);
          assert.equal((await state(page)).player.place, place);
        }
      }
    });
    await check("A new day starts from the beginning", async () => {
      page.once("dialog", (dialog) => void dialog.accept());
      const loaded = page.waitForEvent("load");
      await click(page, "Start a new day");
      await loaded;
      await waitForGame(page);
      await reload(page);
      assert.equal((await state(page)).story.stage, "commute");
    });
  }),
]);

await Promise.all([website.close(), withWindowGame.close()]);
finish();
