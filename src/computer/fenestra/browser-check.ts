// The menus of a right-click (PC-10), with mouse and keyboard. src/computer/browser-check.ts runs this for a visitor of
// its own. The menus inside Studio and Rash are in src/developer-tools/browser-check.ts.

import assert from "node:assert/strict";
import type { Locator, Page } from "playwright-core";
import type { FolderCheck } from "../../../checks/folder-browser.ts";
import { openTool } from "../../../checks/play.ts";
import { holdClock, send, startWork, waitForCrash, waitForGame } from "../../../checks/window-game.ts";
import type { GameEvent } from "../../shared/events.ts";
import { TEST_SITE } from "../../shared/state.ts";

const RIGHT = { button: "right" } as const;
const OWN = "Browser's own menu";

/** Whether the browser may show its own menu after the last right-click. Without a screen, that menu itself cannot be seen. */
const watchBrowserMenu = (page: Page) => page.addInitScript(() => {
  addEventListener("contextmenu", (event) => {
    setTimeout(() => Object.assign(window, { ownMenu: !event.defaultPrevented }));
  }, true);
});
const isBrowserMenu = async (page: Page | ReturnType<Page["frames"]>[number]) => {
  await page.waitForTimeout(100);
  return page.evaluate(() => (window as unknown as { ownMenu?: boolean }).ownMenu);
};

export async function checkMenus({ check, site }: Pick<FolderCheck, "check" | "site">): Promise<void> {
  const { page, problems } = await site.visit({ permissions: ["clipboard-read", "clipboard-write"], viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(15_000);
  await watchBrowserMenu(page);
  await page.addInitScript(() => { window.todaysCrash = 9 * 60 + 8; });
  await page.goto(site.url);
  await waitForGame(page);
  await holdClock(page); // Nobody comes to the desk, except in the check about that.
  await startWork(page);
  await send(page, { type: "player/moved-to", place: "desk" });

  const monitor = page.getByTestId("monitor");
  const menu = monitor.getByRole("menu");
  const entry = (name: string | RegExp) => menu.getByRole("menuitem", { name, exact: true });
  const entries = () => menu.locator("button > span").allInnerTexts();
  const choose = async (at: Locator, ...names: string[]) => {
    await at.click(RIGHT);
    for (const name of names) {
      await entry(name).click();
    }
    await menu.waitFor({ state: "detached" });
  };
  const icon = (name: string) => page.getByRole("button", { name: `Open ${name}`, exact: true });
  const inTaskBar = (name: string) => page.getByRole("list", { name: "Open windows" }).getByRole("button", { name, exact: true });
  /** A place on the desktop with nothing on it. */
  const clickDesktop = async () => {
    const { x, y, width, height } = (await monitor.boundingBox())!;
    await page.mouse.click(x + width * 0.6, y + height * 0.5, RIGHT);
  };

  await check("The desktop, its icons and the task bar have menus (PC-10)", async () => {
    await clickDesktop();
    assert.deepEqual(await entries(), ["Open Files", "New note in Blotter", "New folder", OWN]);
    await entry("New folder").click();
    await page.keyboard.type("Alex's old notes");
    await page.keyboard.press("Enter");
    await choose(icon("Alex's old notes"), "Open in Rash");
    const rash = page.getByRole("region", { name: "Rash", exact: true });
    await rash.getByText(/~\/Desktop\/Alex's old notes\s+\$/).last().waitFor();
    assert.equal(await rash.getByText(/No such file|cd:/).count(), 0);
    await rash.getByRole("button", { name: "Close Rash" }).click();
    await choose(icon("Alex's old notes"), "Rename");
    await page.keyboard.type("Older");
    await page.keyboard.press("Enter");
    await choose(icon("Older"), "Delete", "Keep");
    await choose(icon("Older"), "Delete", "Delete");
    await icon("Older").waitFor({ state: "detached" });

    await clickDesktop();
    await entry("New note in Blotter").click();
    const blotter = page.getByRole("region", { name: "Blotter", exact: true });
    await blotter.waitFor();
    await choose(inTaskBar("Blotter"), "Minimize");
    await blotter.waitFor({ state: "hidden" });
    await choose(inTaskBar("Blotter"), "Restore");
    await blotter.waitFor();
    await choose(inTaskBar("Blotter"), "Close");
    assert.equal(await inTaskBar("Blotter").count(), 0);
  });

  await check("The whole menu is on the monitor, at every edge and in small windows", async () => {
    for (const size of [{ width: 1600, height: 900 }, { width: 1024, height: 600 }, { width: 760, height: 480 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize(size);
      // A new size closes the menu. On a busy computer, the page hears about it late, and that must not be after the click.
      await page.waitForFunction(({ width, height }) => innerWidth === width && innerHeight === height, size);
      await page.evaluate(() => new Promise<void>((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done())); }));
      await page.waitForTimeout(200);
      const screen = (await monitor.boundingBox())!;
      const right = Math.min(screen.x + screen.width, size.width);
      const bottom = Math.min(screen.y + screen.height, size.height);
      for (const [x, y] of [[screen.x + 4, screen.y + 4], [right - 4, screen.y + 4], [screen.x + 4, bottom - 4], [right - 4, bottom - 4]] as const) {
        await page.mouse.click(x, y, RIGHT);
        const box = (await menu.boundingBox())!;
        const where = `${size.width} × ${size.height}, click at ${Math.round(x)}, ${Math.round(y)}: ${JSON.stringify(box)}`;
        assert.ok(box.x >= screen.x - 1 && box.y >= screen.y - 1 && box.x + box.width <= right + 1 && box.y + box.height <= bottom + 1, where);
        await page.keyboard.press("Escape");
        await menu.waitFor({ state: "detached" });
      }
    }
  });

  await check("The keyboard opens the menu, moves in it without arrow keys, and Escape gives the focus back", async () => {
    const mail = await openTool(page, "Mail");
    const message = mail.getByRole("button", { name: /Your first day with real tickets/ });
    const hasFocus = (at: Locator) => at.evaluate((element) => element === document.activeElement);
    for (const key of ["Shift+F10", "ContextMenu"]) {
      await message.focus();
      await page.keyboard.press(key);
      assert.ok(await hasFocus(entry("Open")), `${key}: the first entry is not marked`);
      await page.keyboard.press("Tab");
      assert.ok(await hasFocus(entry("Copy the message"))); // An unread message cannot be marked as unread.
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("b");
      assert.ok(await hasFocus(entry(OWN)));
      await page.keyboard.press("Escape");
      assert.equal(await menu.count(), 0);
      assert.ok(await hasFocus(message), `${key}: the focus is not back`);
    }
    await page.keyboard.press("Shift+F10");
    await page.keyboard.press("Enter");
    await mail.getByText("so today you write code").waitFor();
    await choose(message, "Mark as unread");
  });

  await check("Text can be cut, copied, pasted and searched for, and a refused clipboard is explained", async () => {
    const blotter = await openTool(page, "Blotter");
    const paper = blotter.getByLabel("Notes");
    await paper.fill("nullable date");
    await paper.click(RIGHT);
    await entry(/^Select all/).click();
    await paper.click({ ...RIGHT, position: { x: 30, y: 14 } });
    await entry(/^Cut/).click();
    assert.equal(await paper.inputValue(), "");
    await paper.click(RIGHT);
    await entry(/^Paste/).click();
    await page.waitForFunction(() => document.querySelector<HTMLTextAreaElement>("[aria-label=Notes]")!.value === "nullable date");
    await page.keyboard.press("ControlOrMeta+z");
    assert.equal(await paper.inputValue(), "", "Ctrl+Z does not undo a paste from the menu");
    await page.keyboard.press(process.platform === "darwin" ? "Meta+Shift+z" : "Control+y");

    await page.context().clearPermissions();
    await paper.click(RIGHT);
    await entry(/^Paste/).click();
    await monitor.getByRole("status").getByText(/Ctrl\+V works/).waitFor();
    assert.equal(await paper.inputValue(), "nullable date");

    await page.keyboard.press("ControlOrMeta+a");
    await paper.click({ ...RIGHT, position: { x: 30, y: 14 } });
    await entry("Search the web for “nullable date”").click();
    const browser = page.getByRole("region", { name: "Browser", exact: true });
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>("[aria-label=Address]")?.value.includes("nullable"));
    await browser.getByRole("button", { name: "Close Browser" }).click();
  });

  await check("The browser's own menu opens with Shift, and once after the entry for it", async () => {
    const mail = await openTool(page, "Mail");
    const place = mail.getByRole("button", { name: /Elevator inspection/ });
    await place.click({ ...RIGHT, modifiers: ["Shift"] });
    assert.deepEqual([await isBrowserMenu(page), await menu.count()], [true, 0]);
    await choose(place, OWN);
    await monitor.getByRole("status").getByText("Right-click once more for your browser's own menu.").waitFor();
    await place.click(RIGHT);
    assert.deepEqual([await isBrowserMenu(page), await menu.count()], [true, 0]);
    await place.click(RIGHT);
    assert.deepEqual([await isBrowserMenu(page), await menu.count()], [false, 1]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Pause" }).click(RIGHT);
    assert.deepEqual([await isBrowserMenu(page), await menu.count()], [true, 0], "Outside the monitor, nothing changes");
  });

  await check("A page of the bank has the Browser's menu too, although it is in a frame", async () => {
    await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
    const browser = await openTool(page, "Browser");
    await browser.getByLabel("Address").fill(`${TEST_SITE}/customers/1`);
    await browser.getByLabel("Address").press("Enter");
    const heading = browser.frameLocator("iframe").getByRole("heading", { name: "Ruth Adeyemi" });
    await heading.waitFor({ timeout: 60_000 });
    const frame = page.frames().at(-1)!;
    const click = await heading.boundingBox();
    await heading.click(RIGHT);
    await entry("Reload").waitFor();
    const box = (await menu.boundingBox())!;
    assert.ok(Math.abs(box.x - (click!.x + click!.width / 2)) < 3, "The menu is not at the mouse");
    await entry(OWN).click();
    await monitor.getByRole("status").getByText("Right-click once more").waitFor();
    await heading.click(RIGHT);
    assert.deepEqual([await isBrowserMenu(frame), await menu.count()], [true, 0]);
    await heading.dblclick({ position: { x: 12, y: 12 } }); // Selects a word.
    await heading.click({ ...RIGHT, position: { x: 12, y: 12 } });
    await entry("Search the web for “Ruth”").waitFor();
    await heading.click();
    await menu.waitFor({ state: "detached" });
    await browser.getByRole("button", { name: "Close Browser" }).click();
  });

  await check("The menu closes with a click elsewhere, a pause, and everything that takes the monitor away", async () => {
    const open = async () => {
      await clickDesktop();
      await menu.waitFor();
    };
    const closed = async (why: string) => {
      await menu.waitFor({ state: "detached", timeout: 3000 }).catch(() => assert.fail(`The menu is still open: ${why}`));
    };
    for (const name of await page.getByRole("list", { name: "Open windows" }).getByRole("button").evaluateAll((all) => all.map((one) => one.getAttribute("aria-label") ?? one.textContent))) {
      await choose(inTaskBar(name), "Close");
    }
    await open();
    await icon("Mail").click();
    await closed("a click on an icon");
    await choose(inTaskBar("Mail"), "Close");
    await open();
    await page.mouse.wheel(0, 100); // Over the menu itself, this only scrolls a long menu.
    await page.keyboard.press("Escape");

    await open();
    await send(page, { type: "clock/paused" });
    await closed("a pause");
    await send(page, { type: "clock/resumed" });

    for (const [why, away, back] of [
      ["the player looks away", [{ type: "player/looked-at", view: "room" }], [{ type: "player/looked-at", view: "monitor" }]],
      ["Diane is at the desk", [{ type: "visit/started", person: "diane", arrivesAt: 0 }, { type: "visit/arrived", person: "diane" }], [{ type: "visit/ended", person: "diane" }, { type: "player/looked-at", view: "monitor" }]],
      ["the computer sleeps", [{ type: "power/asleep" }], [{ type: "power/awake" }]],
    ] as [string, GameEvent[], GameEvent[]][]) {
      await open();
      await send(page, ...away);
      await closed(why);
      await send(page, ...back);
      assert.equal(await page.getByRole("menu").count(), 0, `The menu is back: ${why}`);
    }
    await open();
    await waitForCrash(page, "blue");
    await closed("a crash");
  });
  await check("No errors while the menus were used", () => assert.deepEqual(problems, []));
  await page.context().close();
}
