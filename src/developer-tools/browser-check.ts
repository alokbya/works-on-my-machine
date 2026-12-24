// What can go wrong for the player: wrong answers, code that never ends, a refused push, and a reload at a bad moment.
// The whole of mission 1 as a person plays it is in src/computer/browser-check.ts.
//   npm run check -- folders developer-tools

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { filesWithAnswer, readAnswers } from "../../checks/answers.ts";
import { readFolder } from "../../checks/files.ts";
import type { FolderCheck, RunFolderCheck } from "../../checks/folder-browser.ts";
import { BUILD_MS, commitAndPush, openTool, replaceFile } from "../../checks/play.ts";
import { send, startWork, state, waitForGame } from "../../checks/window-game.ts";
import type { Mission } from "../shared/formats/mission.ts";
import { TEST_SITE } from "../shared/state.ts";

const content = readFolder("content");
const FILE = "CustomerPage.cs";
const answer = (id: string) => filesWithAnswer(content, "mission-1", id)[FILE]!;

/** Fails if the page stops reacting while the action runs. Returns the longest time between two frames. */
async function watchFrames(page: Page, action: () => Promise<unknown>): Promise<void> {
  await page.evaluate(() => {
    const watch = { last: performance.now(), longest: 0, running: true };
    Object.assign(window, { frameWatch: watch });
    const next = () => {
      const now = performance.now();
      watch.longest = Math.max(watch.longest, now - watch.last);
      watch.last = now;
      if (watch.running) {
        requestAnimationFrame(next);
      }
    };
    requestAnimationFrame(next);
  });
  await action();
  const longest = await page.evaluate(() => {
    const { frameWatch } = window as unknown as { frameWatch: { longest: number; running: boolean } };
    frameWatch.running = false;
    return frameWatch.longest;
  });
  assert.ok(longest < 1500, `The page did not react for ${Math.round(longest)} ms`);
}

async function wrongAnswers({ page, check }: FolderCheck): Promise<void> {
  const wrong = readAnswers(content, "mission-1").answers.filter(({ kind }) => kind === "wrong");
  const statuses = { "tests failed": "Tests failed", "stopped": "Stopped", "did not compile": "Did not compile", "passed": "Passed" };
  const before = (await state(page)).computer.deployed;
  await check("Every wrong answer of mission 1 can be pushed, and waits in the queue", async () => {
    for (const { id } of wrong) {
      await replaceFile(page, FILE, answer(id));
      assert.match(await commitAndPush(page, `Try: ${id}`), /^Pushed/);
    }
  });
  const mule = await openTool(page, "Build Mule");
  for (const { id, label, build } of wrong) {
    await check(`${label}: Build Mule says "${statuses[build.outcome]}"`, async () => {
      const entry = mule.getByRole("navigation", { name: "Builds" }).getByRole("button", { name: `Try: ${id}` });
      await watchFrames(page, () => entry.getByText(statuses[build.outcome], { exact: true }).waitFor({ timeout: BUILD_MS }));
      await entry.click();
      const log = await mule.getByLabel(/^Log of build/).innerText();
      for (const text of build.shows ?? []) {
        assert.ok(log.includes(text), `"${text}" is not in the log:\n${log}`);
      }
    });
  }
  await check("After the wrong answers, the test site is as before and the ticket does not close", async () => {
    const { computer, missions } = await state(page);
    assert.equal(computer.deployed, before);
    assert.equal(missions["mission-1"].solved, false);
    const tickets = await openTool(page, "Tickets");
    await tickets.getByRole("button", { name: "Close ticket", exact: true }).click();
    await tickets.getByText("the problem is still there").waitFor();
  });
}

async function endlessLoops({ page, check }: FolderCheck): Promise<void> {
  await check("An endless loop does not freeze Studio, and the next run works", async () => {
    await replaceFile(page, FILE, answer("endless-loop"));
    const studio = await openTool(page, "Lanternworks Studio");
    await watchFrames(page, async () => {
      await studio.getByRole("button", { name: "Run tests" }).click();
      await studio.getByText("still running after 3 seconds").waitFor({ timeout: 30_000 });
    });
    await replaceFile(page, FILE, answer("fix"));
    await studio.getByRole("button", { name: "Run tests" }).click();
    await studio.getByRole("status").getByText("All tests passed").waitFor({ timeout: 30_000 });
  });
  await check("An endless loop that no test finds does not freeze the test site", async () => {
    const list = content["codebases/bank/code/CustomerListPage.cs"]!;
    const loop = list.replace("        return", "        while (true) { }\n        return");
    assert.notEqual(loop, list);
    await replaceFile(page, "CustomerListPage.cs", loop);
    assert.match(await commitAndPush(page, "Add a loop"), /^Pushed/);
    await page.waitForFunction((old) => window.game!.getState().computer.deployed !== old, (await state(page)).computer.deployed, { timeout: BUILD_MS });
    const browser = await openTool(page, "Browser");
    await watchFrames(page, async () => {
      await browser.getByRole("button", { name: "Customer lookup (test site)" }).click();
      await browser.getByRole("heading", { name: "The page took too long" }).waitFor({ timeout: 30_000 });
    });
    await browser.getByLabel("Address").fill(`${TEST_SITE}/customers/1`);
    await browser.getByLabel("Address").press("Enter");
    await browser.frameLocator("iframe").getByRole("heading", { name: "Ruth Adeyemi" }).waitFor({ timeout: 30_000 });
    assert.equal((await state(page)).missions["mission-1"].solved, true); // The ticket is about another page.
  });
}

async function coworkers({ page, check }: FolderCheck): Promise<void> {
  const studio = await openTool(page, "Lanternworks Studio");
  const say = (text: string | RegExp) => studio.getByText(text).waitFor();
  const push = () => studio.getByRole("button", { name: /^Push/ }).click();
  const pull = () => studio.getByRole("button", { name: "Pull" }).click();
  const pushAsSam = async (folder: string, files: Record<string, string>) => {
    await page.evaluate(([name, changed]) => {
      const mission = window.game!.missions["mission-1"]! as { -readonly [Key in keyof Mission]: Mission[Key] };
      mission.coworkerCommits = [
        { folder: name, author: "sam", message: `Work on ${name}`, when: { after: "mission/started", minutes: 0 }, files: changed },
      ];
    }, [folder, files] as const);
    const builds = await page.evaluate(() => window.game!.getState().clock.minutes);
    await page.waitForFunction((minutes) => Math.floor(window.game!.getState().clock.minutes) > Math.floor(minutes), builds, { timeout: 15_000 });
    const mule = await openTool(page, "Build Mule");
    await mule.getByRole("navigation", { name: "Builds" }).getByText(`Work on ${folder}`).waitFor();
    await openTool(page, "Lanternworks Studio");
  };

  await check("Git explains why there is nothing to push, and what a commit needs", async () => {
    await studio.getByRole("tab", { name: "Git" }).click();
    await push();
    await say("There is nothing to push. The server already has all your commits.");
    await replaceFile(page, FILE, answer("fix"));
    await studio.getByRole("tab", { name: "Git" }).click();
    await push();
    await say(/Your changes are not committed yet/);
    await studio.getByRole("button", { name: "Commit", exact: true }).click();
    await say(/Write a commit message first/);
  });
  await check("The server refuses a push when a coworker was faster, and Studio says so in plain words", async () => {
    await pushAsSam("a comment", { "Layout.tsx": `// Reviewed by Sam.\n${content["codebases/bank/code/Layout.tsx"]}` });
    assert.match(await commitAndPush(page, "Show Open"), /^The server refused your push, because it has 1 commit by Sam Whitfield/);
  });
  await check("After a pull, the push goes through with both changes", async () => {
    await pull();
    await say(/^Pulled 1 commit by Sam Whitfield, and merged them with yours/);
    await push();
    await say(/^Pushed 2 commits/);
    const files = await page.evaluate(() => window.game!.services.repository.workingFiles());
    assert.ok(files["Layout.tsx"]!.startsWith("// Reviewed by Sam."));
    assert.equal(files[FILE], answer("fix"));
  });
  await check("A conflict is explained, survives a reload, and ends with a commit", async () => {
    await pushAsSam("the same line", { [FILE]: answer("pasted-na") });
    await replaceFile(page, FILE, answer("fix-with-has-value"));
    assert.match(await commitAndPush(page, "Use HasValue"), /^The server refused your push/);
    await pull();
    await say(/you both changed the same lines in CustomerPage\.cs/);
    await page.reload();
    await waitForGame(page);
    await say("Merge in progress");
    await studio.getByLabel("Commit message").fill("Merge");
    await studio.getByRole("button", { name: "Commit", exact: true }).click();
    await say(/still has conflict markers/);
    await replaceFile(page, FILE, answer("fix"));
    assert.match(await commitAndPush(page, "Merge Sam's change, and keep Open"), /^Pushed 2 commits/);
  });
}

async function pause({ page, check }: FolderCheck): Promise<void> {
  await check("Build Mule waits while the game is paused, and goes on afterwards", async () => {
    await replaceFile(page, FILE, answer("fix"));
    assert.match(await commitAndPush(page, "Show Open"), /^Pushed/);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const { deployed } = (await state(page)).computer;
    await page.waitForTimeout(13_000); // Longer than a build takes.
    assert.equal((await state(page)).computer.deployed, deployed);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.waitForFunction(() => window.game!.getState().missions["mission-1"].solved, undefined, { timeout: BUILD_MS });
  });
}

async function database({ page, check }: FolderCheck): Promise<void> {
  const rowkeeper = await openTool(page, "Rowkeeper");
  const query = async (sql: string) => {
    await rowkeeper.getByLabel("SQL").fill(sql);
    await rowkeeper.getByRole("button", { name: "Run query" }).click();
  };
  await check("A query that never ends is stopped, and the database still works", async () => {
    await watchFrames(page, async () => {
      await query("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT max(i) FROM n");
      await rowkeeper.getByRole("alert").waitFor({ timeout: 20_000 });
    });
    await query("SELECT count(*) AS customers FROM customers");
    await rowkeeper.getByRole("cell", { name: "12" }).waitFor();
  });
  await check("Data changed in Rowkeeper does not solve the ticket, and can be restored", async () => {
    await query("UPDATE accounts SET closed_on = '2015-11-01' WHERE closed_on IS NULL");
    await rowkeeper.getByText(/^Done\. \d+ rows changed/).waitFor();
    const studio = await openTool(page, "Lanternworks Studio");
    await studio.getByRole("button", { name: "Run tests" }).click();
    await studio.getByRole("status").getByText("Tests failed").waitFor({ timeout: 30_000 });
    await openTool(page, "Rowkeeper");
    await rowkeeper.getByRole("button", { name: "Restore this morning's copy" }).click();
    await rowkeeper.getByRole("button", { name: "Restore", exact: true }).click();
    await query("SELECT count(*) > 0 AS open_accounts FROM accounts WHERE closed_on IS NULL");
    await rowkeeper.getByRole("cell", { name: "1", exact: true }).waitFor();
  });
}

const run: RunFolderCheck = async (first) => {
  /** Every group is a visitor of its own, with a new game. */
  const asNewVisitor = async (name: string, group: (check: FolderCheck) => Promise<void>) => {
    const { page, problems } = await first.site.visit();
    page.setDefaultTimeout(15_000);
    try {
      await page.goto(first.site.url);
      await waitForGame(page);
      await startWork(page);
      await send(page, { type: "player/moved-to", place: "desk" });
      if ((await state(page)).missions["mission-1"].status === "waiting") {
        await send(page, { type: "mission/started", mission: "mission-1" });
      }
      await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
      await group({ ...first, page });
    } catch (error) {
      await first.check(`${name}: stopped early`, () => { throw error; });
    }
    await first.check(`${name}: no errors on the page`, () => assert.deepEqual(problems, []));
    await page.context().close();
  };
  // Not all at once: every visitor starts a C# compiler of its own.
  await Promise.all([
    asNewVisitor("Wrong answers", wrongAnswers),
    asNewVisitor("Endless loops", endlessLoops).then(() => asNewVisitor("Database", database)),
    asNewVisitor("Coworkers", coworkers).then(() => asNewVisitor("Pause", pause)),
  ]);
};

export default run;
