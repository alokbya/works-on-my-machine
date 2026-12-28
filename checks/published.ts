// Visits the published website like a new player, and compares its files with the ones in dist/.
//   npm run build && npm run check-published -- https://works-on-my-machine-game.netlify.app/
//
// Not part of `npm run check`, because it is about a web host and not about this project's code. README.md says when to
// run it. It also prints how much a visit downloads, because the host's free plan has a limit.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import type { ConsoleMessage, Locator, Page } from "playwright-core";
import { TEST_SITE } from "../src/shared/state.ts";
import { openAddress } from "./browser-page.ts";
import { projectFolder } from "./files.ts";
import { openTool } from "./play.ts";
import { createReport } from "./report.ts";

const address = process.argv[2];
if (!address?.startsWith("https://")) {
  console.error("Say which website to check, for example: npm run check-published -- https://works-on-my-machine-game.netlify.app/");
  process.exit(1);
}
/** Asks again if the connection breaks, like a browser. A wrong answer counts at once. */
async function ask(target: string, options?: RequestInit) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(target, options);
      const bytes = new Uint8Array(await response.arrayBuffer());
      return { url: response.url, status: response.status, bytes, header: (name: string) => response.headers.get(name) ?? "" };
    } catch (error) {
      if (attempt === 3) {
        throw new Error(`No answer from ${target}`, { cause: error });
      }
      await wait(attempt * 1000);
    }
  }
}

/** Where a player arrives. A domain can lead to the same domain with www. */
const url = new URL("/", (await ask(address)).url).href;
const { check, finish } = createReport();
/** A check that needs the page. If it fails, a picture shows what was on the screen. */
const checkPage = (page: Page, name: string, action: () => Promise<void>) => check(name, async () => {
  try {
    await action();
  } catch (error) {
    const picture = `dist-checks/published/${name.replaceAll(/\W+/g, "-")}.png`;
    await page.screenshot({ path: join(projectFolder, picture) });
    throw new Error(`${error instanceof Error ? error.message : String(error)}\nPicture: ${picture}`);
  }
});

const files = readdirSync(join(projectFolder, "dist"), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(join(projectFolder, "dist").length + 1).replaceAll("\\", "/"));
/** The host reads this one and does not show it. */
const published = files.filter((path) => path !== "_headers");
/** A name with a hash. Everything else keeps its name in a new version. */
const HASHED = /^assets\/.+-[\w-]{8}\.\w+$|^compiler\/.+\.[0-9a-z]{10}\.(wasm|dat|js)$/;
/**
 * On its free plan, Netlify adds a comment and a badge ("Hosted on Netlify") to every page. The game's security policy
 * stops the badge: it stays an empty frame that nobody sees and that takes no clicks. The browser reports that.
 */
const withoutBadge = (html: string) => html
  .replace(/<!-- This site is hosted on Netlify\.[\s\S]*?-->\n?/, "")
  .replace(/<script async src="\/\.netlify\/scripts\/hud\?[^>]*><\/script>\n?/, "");
const isAboutBadge = (message: ConsoleMessage) =>
  message.location().url === "about:srcdoc" || message.text().startsWith(`Loading the script '${url}.netlify/scripts/hud?`);
const hash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const megabytes = (bytes: number) => `${(bytes / 1000 / 1000).toFixed(1)} MB`;

const wrong: Record<"content" | "cache" | "type" | "compression", string[]> = { content: [], cache: [], type: [], compression: [] };
await Promise.all(published.map(async (path) => {
  const { status, bytes, header } = await ask(url + path);
  const expected = readFileSync(join(projectFolder, "dist", path));
  const same = path.endsWith(".html")
    ? withoutBadge(new TextDecoder().decode(bytes)).trim() === expected.toString().trim()
    : hash(bytes) === hash(expected);
  if (status !== 200 || !same) {
    wrong.content.push(`${path} (${status})`);
  }
  if (HASHED.test(path) !== /max-age=86400$/.test(header("cache-control"))) {
    wrong.cache.push(`${path}: ${header("cache-control")}`);
  }
  // A browser only starts to compile WebAssembly during the download if it has the right type.
  if (path.endsWith(".wasm") && header("content-type") !== "application/wasm") {
    wrong.type.push(`${path}: ${header("content-type")}`);
  }
  if (/\.(wasm|js|css)$/.test(path) && bytes.length > 100_000 && !header("content-encoding")) {
    wrong.compression.push(path);
  }
}));
await check(`The website has the same ${published.length} files as dist/`, () => assert.deepEqual(wrong.content, []));
await check("Browsers keep the files with a hash in their name for a day, and ask about all others", () => assert.deepEqual(wrong.cache, []));
await check("WebAssembly has its own content type", () => assert.deepEqual(wrong.type, []));
await check("Large files are compressed", () => assert.deepEqual(wrong.compression, []));
await check("The solutions and other files of the project are not there", async () => {
  for (const path of ["docs/solutions.md", "content/", "package.json", "does-not-exist"]) {
    assert.equal((await ask(url + path)).status, 404, path);
  }
});
await check("http leads to https", async () => {
  const { status, header } = await ask(url.replace("https:", "http:"), { redirect: "manual" });
  assert.equal(status, 301);
  assert.match(header("location"), /^https:/);
});

/** Counts what arrives over the network. A file from the browser's own memory counts as nothing. */
function countDownloads(page: Page): () => number {
  let bytes = 0;
  page.context().on("requestfinished", async (request) => {
    bytes += await request.sizes().then(({ responseBodySize }) => responseBodySize, () => 0);
  });
  return () => {
    const counted = bytes;
    bytes = 0;
    return counted;
  };
}

const TIMEOUT_MS = 30_000;
/** For downloads that nothing on the screen waits for. */
const SETTLE_MS = 2000;
const DESKTOP = { viewport: { width: 1440, height: 900 } };

async function office(): Promise<void> {
  const site = await openAddress(url, { ignore: isAboutBadge });
  const { page, problems } = await site.visit(DESKTOP);
  page.setDefaultTimeout(TIMEOUT_MS);
  const downloaded = countDownloads(page);
  await checkPage(page, "The game opens, and the C# compiler starts", async () => {
    const started = Date.now();
    await page.goto(url);
    await page.getByRole("button", { name: /Skip to your desk/ }).waitFor();
    console.log(`      ready after ${((Date.now() - started) / 1000).toFixed(1)} s`);
  });
  await checkPage(page, "The 3D office draws", async () => {
    await page.keyboard.press("Space");
    await page.getByLabel("Full name").fill("Alex Rivera");
    await page.keyboard.press("Enter");
    await page.locator('[data-scene="ready"] canvas').waitFor();
    console.log(`      first visit, up to the 3D office: ${megabytes(downloaded())}`);
  });
  await check("In the 3D office: no errors, blocked files or requests to other sites", () => assert.deepEqual(problems, []));
  await site.close();
}

/** Without 3D, where a click is enough to get to the desk. */
async function computer(): Promise<void> {
  const site = await openAddress(url, { with3D: false, ignore: isAboutBadge });
  const { page, problems } = await site.visit(DESKTOP);
  page.setDefaultTimeout(TIMEOUT_MS);
  const downloaded = countDownloads(page);
  const taskBar = page.getByRole("navigation", { name: "Task bar" });
  let atWork = false;
  await checkPage(page, "A player gets to the desk", async () => {
    await page.goto(url);
    await page.getByRole("button", { name: /Skip to your desk/ }).click();
    await page.getByLabel("Full name").fill("Alex Rivera");
    await page.keyboard.press("Enter");
    const listenUntil = async (there: Locator) => {
      for (let line = 0; line < 30 && !await there.isVisible(); line++) {
        await page.keyboard.press("Space");
        await page.waitForTimeout(150);
      }
    };
    await listenUntil(page.getByRole("group", { name: "Your introduction" }));
    await page.keyboard.press("2");
    const desk = page.getByRole("button", { name: "Back to your desk" });
    await listenUntil(desk);
    await desk.click();
    await taskBar.waitFor();
    atWork = true;
  });
  if (atWork) {
    await checkPage(page, "Studio builds the bank's code and runs its tests", async () => {
      const studio = await openTool(page, "Lanternworks Studio");
      await studio.getByRole("button", { name: "Run tests" }).click();
      await studio.getByRole("status").getByText(/All tests passed|Tests failed/).waitFor();
    });
    await checkPage(page, "Rowkeeper runs a query", async () => {
      const rowkeeper = await openTool(page, "Rowkeeper");
      await rowkeeper.getByLabel("SQL").fill("SELECT count(*) AS customers FROM customers");
      await rowkeeper.getByRole("button", { name: "Run query" }).click();
      await rowkeeper.getByRole("cell", { name: "12" }).waitFor();
    });
    await checkPage(page, "The bank's test site shows a page", async () => {
      const browser = await openTool(page, "Browser");
      await browser.getByLabel("Address").fill(`${TEST_SITE}/customers`);
      await browser.getByLabel("Address").press("Enter");
      await browser.frameLocator("iframe").getByRole("row").nth(5).waitFor();
    });
    await page.waitForTimeout(SETTLE_MS);
    const first = downloaded();
    await checkPage(page, "After a reload, the player is still at work, and the browser has kept the files", async () => {
      await page.reload();
      await taskBar.waitFor();
      // The page comes from the C# compiler, so the compiler has started again.
      await page.getByRole("region", { name: "Browser", exact: true }).first().frameLocator("iframe").getByRole("row").nth(5).waitFor();
      await page.waitForTimeout(SETTLE_MS);
      const second = downloaded();
      console.log(`      first visit, without the 3D office: ${megabytes(first)}`);
      console.log(`      after the reload: ${megabytes(second)}`);
      assert.ok(second < first / 10, "The browser downloaded the game again.");
    });
  }
  await check("At the computer: no errors, blocked files or requests to other sites", () => assert.deepEqual(problems, []));
  await site.close();
}

await Promise.all([office(), computer()]);
finish();
