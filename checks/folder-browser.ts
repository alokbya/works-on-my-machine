// Runs every folder's own browser check: src/<folder>/browser-check.ts, next to the code that it checks.
//   npm run check -- folders
//   npm run check -- folders office   only that folder
//
// These checks use a build with two additions, which the real website does not have: `window.game`, to put the game in
// any situation, and the example mission in place of mission 1 as long as mission 1 is not written.

import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Page } from "playwright-core";
import { PART_IDS } from "../src/shared/parts.ts";
import { type OpenedSite, openSite, withPlainOffice } from "./browser-page.ts";
import { projectFolder } from "./files.ts";
import { createReport } from "./report.ts";
import { send, startWork, state, waitForGame } from "./window-game.ts";

export interface FolderCheck {
  /** An open game at the start of the workday, with the player at the desk and mission 1 open. */
  readonly page: Page;
  /** Runs one named check. It fails if the action throws, for example from node:assert. */
  check(name: string, action: () => unknown): Promise<void>;
  /** For a second visitor, or a game in another situation. */
  readonly site: OpenedSite;
}

/** The default export of a browser-check.ts file. */
export type RunFolderCheck = (check: FolderCheck) => Promise<void>;

const wanted = process.argv.slice(2);
const found = PART_IDS
  .filter((id) => wanted.length === 0 || wanted.includes(id))
  .map((id) => ({ id, file: join(projectFolder, "src", id, "browser-check.ts") }))
  .filter(({ file }) => existsSync(file));

const { check, finish } = createReport();
const game = await openSite("dist-checks/game");
/** Only the office's own check needs the 3D office. */
const siteFor = (id: string): OpenedSite => id === "office" ? game : withPlainOffice(game);
await check("The build for these checks has window.game and a first mission", async () => {
  const { page } = await withPlainOffice(game).visit();
  await page.goto(game.url);
  await page.waitForFunction(() => window.game?.missions["mission-1"]);
  await page.context().close();
});

async function checkFolder({ id, file }: (typeof found)[number]): Promise<void> {
  const site = siteFor(id);
  const { page, problems } = await site.visit();
  page.setDefaultTimeout(20_000);
  try {
    const { default: run } = await import(pathToFileURL(file).href) as { default: RunFolderCheck };
    await page.goto(site.url);
    await waitForGame(page);
    // Every visitor's game starts a C# compiler of its own. Until all are ready, the computer has no time for clicks.
    await page.evaluate(() => window.game!.services.csharp.start());
    await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
    await startWork(page);
    await send(page, { type: "player/moved-to", place: "desk" });
    if ((await state(page)).missions["mission-1"].status === "waiting") {
      await send(page, { type: "mission/started", mission: "mission-1" }); // Story may start it later than at 9 am.
    }
    await run({ page, site, check: (name, action) => check(`${id}: ${name}`, action) });
  } catch (error) {
    await check(`${id}: stopped early`, () => { throw error; });
  }
  await check(`${id}: no errors, blocked files or requests to other sites`, () => {
    if (problems.length > 0) {
      throw new Error(problems.join("\n"));
    }
  });
  await page.context().close();
}

/** Some checks measure time, so a small computer such as GitHub's, with four processors, gets two folders at a time. */
const atOnce = Math.max(2, Math.floor(availableParallelism() / 2));
const waiting = found.filter(({ id }) => id !== "office");
await Promise.all(Array.from({ length: atOnce }, async () => {
  for (let next = waiting.shift(); next; next = waiting.shift()) {
    await checkFolder(next);
  }
}));
// The office walks around in 3D. Without a graphics card that takes most of a small computer, so it comes last and alone.
for (const office of found.filter(({ id }) => id === "office")) {
  await checkFolder(office);
}

await game.close();
finish();
