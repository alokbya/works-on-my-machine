// Opens the phone in Chrome, and plays Pigeon Commute. The check controls the time in the page, so it presses the button at the right moment on
// a slow computer too. A twin of the game runs here with the same random seed, to know when that is.

import assert from "node:assert/strict";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { projectFolder } from "../../checks/files.ts";
import type { RunFolderCheck } from "../../checks/folder-browser.ts";
import { send, startWork, state, waitForGame } from "../../checks/window-game.ts";
import { CRASH_MS, createSession } from "./session.ts";
import { createPilot } from "./test-pilot.ts";

const SCREENSHOT = join(projectFolder, "dist-checks/pigeon-commute.png");
const RANDOM = 0.5;
const FRAME_MS = 16;
const START_TIME = 1_600_000;

/** What was open on the phone is still open. */
const takeOutPhone = (page: Page) => send(page, { type: "player/moved-to", place: "bathroom-stall" }, { type: "player/picked-up", item: "phone" });
/** Only the phone's own picture. The 3D office behind it is a canvas too. */
const phoneScreen = (page: Page) => page.getByRole("group", { name: "Your phone" }).locator("canvas");
const read = async (page: Page, id: string) => Number(await page.getByTestId(id).textContent());

/**
 * Remembers the picture of the game. The function it returns says which share of the picture has clearly changed since.
 * Chrome may draw the same picture with slightly different edges, so small differences do not count.
 */
async function rememberPicture(page: Page): Promise<() => Promise<number>> {
  const read = () => phoneScreen(page).evaluate((canvas: HTMLCanvasElement) => {
    const small = document.createElement("canvas");
    small.width = 240;
    small.height = 135;
    const context = small.getContext("2d")!;
    context.drawImage(canvas, 0, 0, small.width, small.height);
    return [...context.getImageData(0, 0, small.width, small.height).data];
  });
  const before = await read();
  return async () => {
    const now = await read();
    return now.filter((value, index) => Math.abs(value - before[index]!) > 40).length / now.length;
  };
}

const run: RunFolderCheck = async ({ site, check }) => {
  const { page, problems } = await site.visit({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(10_000);
  await page.addInitScript((random) => { Math.random = () => random; }, RANDOM);
  await page.clock.install({ time: START_TIME });
  await page.goto(site.url);
  await waitForGame(page);
  await startWork(page);
  await page.clock.pauseAt(START_TIME + 600_000);

  const pass = (milliseconds: number) => page.clock.runFor(milliseconds);
  const twin = createSession({ saved: null, newSeed: () => Math.floor(RANDOM * 2 ** 32), onEnd: () => {} });
  async function press(): Promise<void> {
    await page.keyboard.press("Space");
    twin.press();
  }
  async function passFrame(): Promise<void> {
    await pass(FRAME_MS);
    twin.frame(FRAME_MS);
  }
  /** Flies to the next wire. */
  async function flyToWire(): Promise<void> {
    const pilot = createPilot();
    const from = twin.flight().stop;
    for (let frame = 0; frame < 1500 && !(twin.flight().perched && twin.flight().stop > from); frame++) {
      if (pilot(twin.flight())) {
        await press();
      }
      await passFrame();
    }
    assert.ok(twin.flight().stop > from, "The pilot found no wire.");
  }

  const app = async () => (await state(page)).phone.app ?? null;

  await check("The phone opens with the time and its applications, and the round button leads back there (OFF-9)", async () => {
    await takeOutPhone(page);
    await pass(100);
    const phone = page.getByRole("group", { name: "Your phone" });
    await phone.getByText("9:00 am").waitFor();
    await phone.getByText("Tuesday, November 17").waitFor();
    await page.keyboard.press("Space"); // No pigeon is waiting for it.
    assert.equal(await app(), null);
    await phone.getByRole("button", { name: "Hold Music" }).focus();
    await page.keyboard.press("Enter");
    await phone.getByRole("button", { name: "Play", exact: true }).waitFor();
    assert.equal(await app(), "music");
    await phone.getByRole("button", { name: "Start screen" }).click();
    await phone.getByRole("button", { name: "Pigeon Commute" }).click();
    assert.equal(await app(), "pigeon");
  });

  await check("The game on the phone starts with its rules", async () => {
    await pass(100);
    await page.getByRole("heading", { name: "Pigeon Commute" }).waitFor();
    await page.getByText("Land on a wire to eat them.").waitFor();
  });

  await check("The space bar takes off, and crumbs count after the pigeon lands on a wire", async () => {
    await press();
    await flyToWire();
    assert.ok(twin.flight().score > 0);
    assert.equal(await read(page, "pigeon-score"), twin.flight().score);
    assert.equal(await read(page, "pigeon-bag"), 0);
  });

  await check("Pause stops the pigeon in mid-air at once, and it goes on after a countdown", async () => {
    await press();
    for (let frame = 0; frame < 20; frame++) {
      await passFrame();
    }
    assert.equal(twin.flight().perched, false);
    await page.screenshot({ path: SCREENSHOT }); // To look at. Git ignores this folder.
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const changedShare = await rememberPicture(page);
    await pass(5000);
    await page.keyboard.press("KeyF");
    assert.equal(await changedShare(), 0, "Something moved during the pause.");

    await page.getByRole("button", { name: "Continue", exact: true }).click();
    // The mouse just clicked "Continue", and the space bar must not press that button again.
    await page.keyboard.press("Space");
    assert.equal((await state(page)).clock.paused, false);
    await pass(1700);
    assert.equal(await changedShare(), 0, "The pigeon moved before the countdown ended.");
    await page.getByText("1", { exact: true }).waitFor();
    await pass(300);
    assert.ok(await changedShare() > 0.01, "The game did not go on.");
  });

  await check("Without a flap the pigeon falls, and the phone shows the score and the best score", async () => {
    for (let tries = 0; tries < 20 && await page.getByTestId("pigeon-final-score").count() === 0; tries++) {
      await pass(3000); // It may still land on a wire.
      if (await page.getByText("Press to fly on").count() > 0) {
        await page.keyboard.press("Space");
      }
    }
    const score = await read(page, "pigeon-final-score");
    assert.ok(score > 0);
    assert.equal(await read(page, "pigeon-best-score"), score);
    assert.equal((await state(page)).phone.bestScore, score);
    await page.getByText("New best").waitFor();
  });

  await check("One click on the phone starts the next flight", async () => {
    await page.getByText("to fly again").click();
    await pass(400);
    assert.equal(await read(page, "pigeon-score"), 0);
    assert.equal(await page.getByTestId("pigeon-final-score").count(), 0);
  });

  await check("A flight goes on after a reload", async () => {
    const bag = await read(page, "pigeon-bag");
    assert.ok(bag > 0, "The first flap should catch the first crumb.");
    await page.reload();
    await page.getByTestId("pigeon-bag").waitFor();
    assert.equal(await read(page, "pigeon-bag"), bag);
    await page.getByText("3", { exact: true }).waitFor();
  });

  await check("Key presses reach only the phone while it is in the player's hands", async () => {
    await page.evaluate(() => {
      const heard: string[] = [];
      Object.assign(window, { heard });
      for (const type of ["keydown", "keyup"] as const) {
        window.addEventListener(type, (event) => heard.push(`${type} ${event.code}`));
      }
    });
    const heard = () => page.evaluate(() => (window as unknown as { heard: string[] }).heard.splice(0));
    for (const key of ["KeyW", "Space", "ArrowUp", "Enter"]) {
      await page.keyboard.press(key);
    }
    assert.deepEqual(await heard(), []);

    await page.keyboard.press("Escape");
    assert.equal((await state(page)).player.holding, null);
    await heard();
    await page.keyboard.press("KeyW");
    assert.deepEqual(await heard(), ["keydown KeyW", "keyup KeyW"]);

    // A key that was already down when the phone came out must not stay down for the rest of the game.
    await page.keyboard.down("KeyW");
    await takeOutPhone(page);
    await page.getByTestId("pigeon-score").waitFor();
    await heard();
    await page.keyboard.up("KeyW");
    assert.deepEqual(await heard(), ["keyup KeyW"]);
  });

  await check("The button puts the phone away, and the best score is still there next time", async () => {
    const { bestScore } = (await state(page)).phone;
    await page.getByRole("button", { name: "Put the phone away" }).click();
    assert.equal((await state(page)).player.holding, null);
    assert.equal(await phoneScreen(page).count(), 0);
    await takeOutPhone(page);
    await pass(3000 + CRASH_MS);
    for (let tries = 0; tries < 20 && await page.getByTestId("pigeon-best-score").count() === 0; tries++) {
      await page.keyboard.press("Space");
      await pass(4000);
    }
    assert.equal(await read(page, "pigeon-best-score"), bestScore);
  });

  await check("No errors in this second visitor's browser", () => assert.deepEqual(problems, []));
  await page.context().close();
};

export default run;
