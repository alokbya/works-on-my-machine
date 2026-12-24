// Builds and opens the page next to this file: does every library from section 9 work under the game's security policy?
//   npm run check -- libraries

import { join } from "node:path";
import { build } from "vite";
import { reactFrame, securityPolicy } from "../../tooling/vite-plugins.ts";
import { openSite } from "../browser-page.ts";
import { projectFolder } from "../files.ts";
import { createReport } from "../report.ts";

const outDir = join(projectFolder, "dist-checks/libraries");
await build({
  configFile: false,
  root: import.meta.dirname,
  base: "./",
  logLevel: "error",
  plugins: [securityPolicy(), reactFrame(projectFolder)],
  worker: { format: "es" },
  build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 20_000 },
});

const { check, finish } = createReport();
const site = await openSite(outDir);
const { page, problems } = await site.visit();
await page.goto(site.url);
await page.waitForFunction(() => Object.keys(window.libraryResults).length === 7, undefined, { timeout: 30_000 })
  .catch(() => problems.push("Some libraries gave no result within 30 seconds."));

for (const [name, result] of Object.entries(await page.evaluate(() => window.libraryResults))) {
  await check(`${name}: ${result}`, () => {
    if (/failed|error/i.test(result)) {
      throw new Error(result);
    }
  });
}

await check("Nothing else went wrong on the page", () => {
  if (problems.length > 0) {
    throw new Error(problems.join("\n"));
  }
});

await check("The player's React code could run in the frame, but cannot reach the game or the network", async () => {
  const frame = page.frames().find((other) => other.url().includes("react-preview-frame"));
  const answers = await frame!.evaluate(async () => {
    const attempt = async (action: () => unknown) => {
      try {
        await action();
        return "allowed";
      } catch {
        return "blocked";
      }
    };
    return {
      runsCode: await attempt(() => new Function("return 1")()),
      readsTheGame: await attempt(() => parent.document.body),
      opensTheSave: await attempt(() => indexedDB.open("works-on-my-machine")),
      usesTheNetwork: await attempt(() => fetch("./index.html")),
    };
  });
  const expected = { runsCode: "allowed", readsTheGame: "blocked", opensTheSave: "blocked", usesTheNetwork: "blocked" };
  if (JSON.stringify(answers) !== JSON.stringify(expected)) {
    throw new Error(JSON.stringify(answers));
  }
});
await site.close();
finish();
