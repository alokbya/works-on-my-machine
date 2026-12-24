// Measures download size, startup time and build time in a real browser. FINDINGS.md quotes the output.
//   npm run measure
// Everything runs one after another, so that the measurements do not disturb each other.

import { cpus } from "node:os";
import { missions } from "../web/missions.js";
import { serve } from "../serve.mjs";
import { build, chooseVersion, launchBrowser, openPrototype, waitUntilReady } from "./browser.mjs";

const browser = await launchBrowser();
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const summary = (values) => `median ${Math.round(median(values))} ms, slowest ${Math.round(Math.max(...values))} ms`;
const megabytes = (bytes) => `${(bytes / 1e6).toFixed(2)} MB`;

/** Opens the page as a new visitor (empty cache), then reloads it. */
async function visit(options, reloads = 1) {
  const server = await serve(options);
  const context = await browser.newContext();
  const page = await context.newPage();
  const first = await openPrototype(page, server.url);
  const downloaded = server.bytesSent();
  const repeats = [];
  for (let i = 0; i < reloads; i++) {
    await page.reload();
    repeats.push(await waitUntilReady(page));
  }
  return { first, repeats, downloaded, repeatDownloaded: server.bytesSent() - downloaded, page, close: async () => { await context.close(); server.close(); } };
}

console.log(`Chrome ${browser.version()}, ${cpus()[0].model.trim()}\n`);

for (const encoding of ["br", "gzip"]) {
  const { first, downloaded, repeatDownloaded, close } = await visit({ encoding });
  console.log(`${encoding}: first visit downloads ${megabytes(downloaded)} (the page shows ${megabytes(first.compressed)}), repeat visit ${megabytes(repeatDownloaded)}`);
  await close();
}

const firsts = [];
const repeats = [];
for (let i = 0; i < 5; i++) {
  const visitor = await visit({}, 2);
  firsts.push(visitor.first.ready);
  repeats.push(...visitor.repeats.map((repeat) => repeat.ready));
  await visitor.close();
}
console.log(`\nReady, no network limit, first visit:  ${summary(firsts)}`);
console.log(`Ready, no network limit, repeat visit: ${summary(repeats)}`);

for (const [encoding, mbps] of [["br", 50], ["br", 10], ["gzip", 10]]) {
  const visitor = await visit({ encoding, mbps });
  console.log(`Ready at ${mbps} Mbit/s with ${encoding}: first visit ${Math.round(visitor.first.ready)} ms, repeat visit ${Math.round(visitor.repeats[0].ready)} ms`);
  await visitor.close();
}

const { page, close } = await visit({}, 0);
const buildVersion = async (missionId, versionId) => {
  await chooseVersion(page, missionId, versionId);
  return (await build(page)).milliseconds;
};
const firstBuild = await buildVersion("mission1", "original");
const laterBuilds = [];
for (let round = 0; round < 4; round++) {
  for (const missionId of ["mission1", "mission2"]) {
    for (const versionId of Object.keys(missions[missionId].versions)) {
      laterBuilds.push(await buildVersion(missionId, versionId));
    }
  }
}
console.log(`\nFirst build after startup: ${Math.round(firstBuild)} ms`);
console.log(`The next ${laterBuilds.length} compile-and-test runs: ${summary(laterBuilds)}`);

const stopped = await buildVersion("limits", "endlessLoop");
const restart = performance.now();
await waitUntilReady(page);
console.log(`Endless loop stopped after ${Math.round(stopped)} ms, compiler ready again ${Math.round(performance.now() - restart)} ms later`);
console.log(`Longest freeze of the page: ${await page.textContent("#freeze")} ms`);
await close();
await browser.close();
