// Drives the real page in a real browser and checks the five points of step 1 in INTENT.md.
//   npm run check
// Four groups run at the same time, each in its own tab with its own compiler.

import assert from "node:assert/strict";
import { missions } from "../web/missions.js";
import { serve } from "../serve.mjs";
import { build, chooseVersion, launchBrowser, openPrototype, waitUntilReady } from "./browser.mjs";

const server = await serve();
const browser = await launchBrowser();
const results = [];

async function check(name, action) {
  try {
    await action();
    report(name);
  } catch (error) {
    report(name, error);
  }
}

function report(name, error) {
  results.push(!error);
  console.log(`${error ? "FAIL" : "pass"}  ${name}`);
  if (error) {
    console.log(String(error.message ?? error).replace(/^/gm, "        "));
  }
}

async function group(options, action) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  try {
    await action(page);
  } catch (error) {
    report("A group of checks stopped early", error);
  } finally {
    await context.close();
  }
}

function assertExpected(result, { outcome, text = [] }) {
  assert.equal(result.outcome, outcome, result.text);
  for (const part of text) {
    assert.ok(result.text.includes(part), `Expected to see: ${part}\nThe page shows:\n${result.text}`);
  }
}

async function checkVersions(page, missionId) {
  for (const [versionId, version] of Object.entries(missions[missionId].versions)) {
    await check(`${missionId}: ${version.label} -> ${version.expect.outcome}`, async () => {
      await chooseVersion(page, missionId, versionId);
      assertExpected(await build(page), version.expect);
    });
  }
}

await Promise.all([
  group({}, async (page) => {
    const startup = await openPrototype(page, server.url);
    await check("The page shows the download size and the startup time", async () => {
      assert.ok(startup.compressed > 1e6 && startup.ready > 0);
      assert.match(await page.textContent("#startup"), /MB.*ms/s);
    });
    await checkVersions(page, "mission2");
  }),

  // A German browser must see the same dates and messages as an English one.
  group({ locale: "de-DE", timezoneId: "Europe/Berlin" }, async (page) => {
    const requests = [];
    const watch = (request) => requests.push(`${request.method()} ${request.url()}`);
    await openPrototype(page, server.url);
    page.context().on("request", watch);
    await checkVersions(page, "mission1");
    await check("Building and testing sends nothing over the network", () => assert.deepEqual(requests, []));

    await check("A crash shows the player's own file and line", async () => {
      await chooseVersion(page, "mission1", "original");
      assert.match((await build(page)).text, /CustomerPage\.cs:line 7/);
    });
  }),

  group({}, async (page) => {
    await openPrototype(page, server.url);
    await check("C# reads a change made in the page's SQLite database", async () => {
      await chooseVersion(page, "mission2", "fix");
      await page.fill("#sql", "UPDATE transactions SET amount_cents = amount_cents + 1 WHERE description = 'Bakery'");
      await page.click("#run-sql");
      assertExpected(await build(page), { outcome: "tests failed", text: ["Expected: 1052.26  But was: 1052.27"] });
    });

    await check("A wrong column name in the SQL shows SQLite's own message", async () => {
      await page.selectOption("#file", "TransactionRepository.cs");
      await page.fill("#code", (await page.inputValue("#code")).replace("posted_at FROM", "posted_on FROM"));
      assertExpected(await build(page), { outcome: "tests failed", text: ["no such column: posted_on"] });
    });

    await check("C# can change only its own copy of the database", async () => {
      await chooseVersion(page, "mission1", "fix");
      await page.selectOption("#file", "AccountRepository.cs");
      await page.fill("#code", (await page.inputValue("#code")).replace(
        "return BankDatabase",
        `BankDatabase.Query("DELETE FROM transactions");\n        return BankDatabase`,
      ));
      assertExpected(await build(page), { outcome: "passed" });
      await page.fill("#sql", "SELECT count(*) AS n FROM transactions");
      await page.click("#run-sql");
      assert.equal(await page.textContent("#rows"), "n\n10");
    });

    await check("Every error of a broken file is listed with its line", async () => {
      await chooseVersion(page, "mission1", "original");
      await page.fill("#code", "public static class CustomerPage\n{\n    int x = \"text\"\n}\n");
      assertExpected(await build(page), { outcome: "did not compile", text: ["CustomerPage.cs(3,19): error CS1002: ; expected"] });
    });
  }),

  group({}, async (page) => {
    await openPrototype(page, server.url);
    for (const [versionId, version] of Object.entries(missions.limits.versions)) {
      await check(`limits: ${version.label} -> ${version.expect.outcome}, and the next build works`, async () => {
        await chooseVersion(page, "limits", versionId);
        assertExpected(await build(page), version.expect);
        await waitUntilReady(page);
        await chooseVersion(page, "mission1", "fix");
        assertExpected(await build(page), { outcome: "passed" });
      });
    }
    await check("The page never froze for longer than half a second", async () => {
      const freeze = Number(await page.textContent("#freeze"));
      assert.ok(freeze < 500, `Longest freeze: ${freeze} ms`);
    });
  }),
]);

await browser.close();
server.close();

const failed = results.filter((passed) => !passed).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exitCode = failed > 0 ? 1 : 0;
