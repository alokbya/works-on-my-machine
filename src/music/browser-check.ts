// Plays real songs in Chrome, without a loudspeaker (OFF-9).

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { RunFolderCheck } from "../../checks/folder-browser.ts";
import { send, startWork, state, waitForGame } from "../../checks/window-game.ts";
import type { MusicState } from "./player.ts";
import { findSong, songAfter, SONGS } from "./songs.ts";

type Sound = { readonly speaker: HTMLAudioElement };
const own = (page: Page): Promise<MusicState> => page.evaluate(() => (window.game as unknown as { ownData(id: string): { getState(): MusicState } }).ownData("music").getState());
/** What the browser really plays, and not what the game believes. */
const sound = (page: Page) => page.evaluate(() => {
  const { currentSrc, currentTime, paused, volume } = (window as unknown as Sound).speaker;
  return { file: currentSrc.replace(/^.*\//, ""), time: currentTime, paused, volume };
});
const isPlaying = (page: Page, song?: string) => page.waitForFunction((id) => {
  const { currentSrc, currentTime, paused } = (window as unknown as Sound).speaker;
  return !paused && currentTime > 0 && (!id || currentSrc.includes(`/${id}-`));
}, song);
const isQuiet = (page: Page) => page.waitForFunction(() => (window as unknown as Sound).speaker.paused);

const run: RunFolderCheck = async ({ site, check }) => {
  const visit = async () => {
    const visitor = await site.visit({ viewport: { width: 1440, height: 900 } });
    visitor.page.setDefaultTimeout(15_000);
    await visitor.page.addInitScript(() => {
      window.Audio = class extends Audio {
        constructor() {
          super();
          Object.assign(window, { speaker: this });
        }
      };
    });
    const songs: string[] = [];
    visitor.page.on("request", (request) => request.url().endsWith(".m4a") && songs.push(request.url().replace(/^.*\/|-[\w-]{8}\.m4a$/g, "")));
    await visitor.page.goto(site.url);
    await waitForGame(visitor.page);
    await startWork(visitor.page);
    await send(visitor.page, { type: "player/moved-to", place: "desk" });
    return { ...visitor, songs };
  };
  const { page, problems, songs } = await visit();
  const monitor = page.getByTestId("monitor");
  const player = monitor.getByRole("region", { name: "Hold Music" });
  const phone = page.getByRole("group", { name: "Your phone" });
  const tray = monitor.getByRole("navigation", { name: "Task bar" }).getByRole("button", { name: /^Hold Music/ }).last();

  await check("Play puts the headphones on, and no song loads before that", async () => {
    await monitor.getByRole("button", { name: "Open Hold Music" }).click();
    await player.getByText("Play puts them on.").waitFor();
    assert.deepEqual(songs, []);
    await player.getByRole("button", { name: "Play", exact: true }).click();
    const { song } = await own(page);
    await isPlaying(page, song);
    assert.equal((await state(page)).player.headphones, true);
    assert.deepEqual([...new Set(songs)], [song]);
    await player.getByRole("heading", { name: findSong(song).title }).waitFor();
  });

  await check("The window, the button next to the clock and the phone always have the same song", async () => {
    const { song } = await own(page);
    const [second, third] = [songAfter(song, 1), songAfter(songAfter(song, 1).id, 1)];
    await tray.click();
    const small = monitor.getByRole("dialog", { name: "Hold Music" });
    await small.getByRole("button", { name: "Next song" }).click();
    await isPlaying(page, second.id);
    await small.getByText(second.title).waitFor();
    await page.keyboard.press("Escape");
    await small.waitFor({ state: "detached" });
    assert.equal(await tray.getAttribute("title"), `Hold Music: ${second.title}`);

    await send(page, { type: "player/moved-to", place: "coffee-machine" }, { type: "player/picked-up", item: "phone" }, { type: "phone/app-opened", app: "music" });
    await isPlaying(page, second.id);
    await phone.getByRole("heading", { name: second.title }).waitFor();
    await phone.getByRole("button", { name: "Next song" }).click();
    await isPlaying(page, third.id);
    await page.keyboard.press("Escape");
    await send(page, { type: "player/moved-to", place: "desk" });
    await player.getByRole("heading", { name: third.title }).waitFor();
    await isPlaying(page, third.id);
  });

  await check("The music waits during a pause and while someone is at the desk", async () => {
    await page.getByRole("button", { name: "Pause", exact: true }).first().click();
    await isQuiet(page);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await isPlaying(page);
    const now = (await state(page)).clock.minutes;
    await send(page, { type: "visit/started", person: "diane", arrivesAt: now + 1 }, { type: "visit/arrived", person: "diane" });
    await isQuiet(page);
    await send(page, { type: "visit/ended", person: "diane" });
    await isPlaying(page);
  });

  await check("The sliders move the song and the volume, with the mouse and with the keyboard on the phone", async () => {
    await send(page, { type: "player/looked-at", view: "monitor" }); // The visitor took the player's eyes off it.
    const wide = (await player.getByLabel("Place in the song").boundingBox())!;
    await page.mouse.move(wide.x + 10, wide.y + wide.height / 2);
    await page.mouse.down();
    await page.mouse.move(wide.x + wide.width / 2, wide.y + wide.height / 2, { steps: 4 });
    assert.ok((await sound(page)).time < 30, "The song jumped before the player let go.");
    await page.mouse.up();
    await page.waitForFunction(() => (window as unknown as Sound).speaker.currentTime > 40);
    await send(page, { type: "player/picked-up", item: "phone" });
    const place = phone.getByLabel("Place in the song");
    await place.focus();
    await page.keyboard.press("Home");
    for (let step = 0; step < 30; step++) {
      await page.keyboard.press("ArrowRight");
    }
    await page.waitForFunction(() => Math.abs((window as unknown as Sound).speaker.currentTime - 32) < 4);
    const { volume } = await sound(page);
    await phone.getByLabel("Volume").focus();
    await page.keyboard.press("Home");
    assert.equal((await sound(page)).volume, 0);
    await page.keyboard.press("End");
    assert.ok((await sound(page)).volume > volume);
    await page.keyboard.press("Escape");
    assert.equal((await state(page)).player.holding, null);
  });

  await check("Every song in the list plays", async () => {
    for (const { id, title } of SONGS) {
      if ((await own(page)).song !== id) { // A click on the song that plays stops it.
        await player.getByRole("listitem").getByRole("button", { name: title }).click();
      }
      await isPlaying(page, id);
    }
  });

  await check("The credits name every song, its musician and its license", async () => {
    await player.getByRole("button", { name: "Credits" }).click();
    for (const { title, musician } of SONGS) {
      await player.getByRole("link", { name: `“${title}” by ${musician}` }).waitFor();
    }
    assert.equal(await player.getByRole("link", { name: /^CC BY / }).count(), SONGS.length);
    await player.getByRole("button", { name: "Songs" }).click();
  });

  await check("After a reload it is quiet, and play goes on from the same place", async () => {
    await player.getByRole("button", { name: "Pause", exact: true }).click();
    await isQuiet(page);
    const { song, at } = await own(page);
    await page.waitForTimeout(700); // The game saves a moment after each change.
    await page.reload();
    await waitForGame(page);
    assert.equal((await sound(page)).file, "");
    await player.getByRole("button", { name: "Play", exact: true }).click();
    await isPlaying(page, song);
    assert.ok((await sound(page)).time >= at, "The song began again.");
  });

  await check("Without the headphones there is no music", async () => {
    await player.getByRole("button", { name: "Take them off" }).click();
    await isQuiet(page);
    assert.equal((await state(page)).player.headphones, false);
    await player.getByRole("button", { name: "Play", exact: true }).waitFor();
  });

  await check("No errors in this second visitor's browser", () => assert.deepEqual(problems, []));
  await page.context().close();

  await check("A song that does not load says so, and the next try works", async () => {
    const other = (await visit()).page;
    await other.route("**/*.m4a", (route) => route.abort());
    const window = other.getByTestId("monitor").getByRole("region", { name: "Hold Music" });
    await other.getByRole("button", { name: "Open Hold Music" }).click();
    await window.getByRole("button", { name: "Play", exact: true }).click();
    const trouble = window.getByText("The song did not arrive.");
    await trouble.waitFor();
    assert.equal((await own(other)).playing, false);
    await other.unroute("**/*.m4a");
    await window.getByRole("button", { name: "Play", exact: true }).click();
    await isPlaying(other);
    assert.equal(await trouble.count(), 0);
    await other.context().close();
  });
};

export default run;
