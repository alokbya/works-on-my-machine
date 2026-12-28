// Plays mission 7 twice, like a person: once with Lanternworks Studio, and once with Rash. checks/missions.ts runs both,
// with other tickets on the same day.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { MissionId } from "../src/shared/missions.ts";
import { readMission } from "../src/shared/formats/mission.ts";
import { TEST_SITE } from "../src/shared/state.ts";
import { filesOfAnswer, filesWithAnswer } from "./answers.ts";
import { BANK } from "./bank-files.ts";
import { readContent } from "./files.ts";
import { commitAndPush, mergeAndDeploy, mergeInRash, openFile, openRequest, openTool, replaceFile, runInRash, ticketCloses } from "./play.ts";
import { state, waitForGame } from "./window-game.ts";

const MISSION: MissionId = "mission-7";
const content = readContent();
const { refused } = readMission(content, MISSION).limitTest!;
const answer = (id: string, path: string) => filesWithAnswer(content, MISSION, id)[path]!;

/** What checks/missions.ts lends to this file. */
export interface Hands {
  step(name: string, action: () => Promise<void>): Promise<void>;
  goTo(page: Page, address: string): ReturnType<typeof openTool>;
  showTicket(page: Page, mission: MissionId): ReturnType<typeof openTool>;
  find(page: Page, text: string): Promise<void>;
  paste(page: Page, text: string): Promise<void>;
  runTests(page: Page, result: "All tests passed" | "Tests failed"): Promise<void>;
  buildLog(page: Page, message: string, result: "Passed" | "Tests failed"): Promise<string>;
  ticketStaysOpen(page: Page, mission: MissionId): Promise<void>;
}

const workingFiles = (page: Page) => page.evaluate(() => window.game!.services.repository.workingFiles());
const bankPage = (page: Page) => page.getByRole("region", { name: "Browser", exact: true }).frameLocator("iframe");

async function hasFilesOf(page: Page, id: string, ...paths: readonly string[]): Promise<void> {
  const files = await workingFiles(page);
  for (const path of paths) {
    assert.equal(files[path], answer(id, path), path);
  }
}

/** The ticket stays open, and says that only the test is missing. */
async function onlyTheTestIsMissing(page: Page, { showTicket }: Hands): Promise<void> {
  const tickets = await showTicket(page, MISSION);
  await tickets.getByRole("button", { name: "Close ticket", exact: true }).click();
  await tickets.getByText(refused).waitFor();
  const [text, frame] = await Promise.all([tickets.getByText(refused).boundingBox(), tickets.boundingBox()]);
  assert.ok(text!.y + text!.height <= frame!.y + frame!.height, "The reason is below the visible part of the window");
  const { status, solved, untested } = (await state(page)).missions[MISSION];
  assert.deepEqual([status, solved, untested], ["open", false, true]);
}

export async function playPackageInStudio(page: Page, hands: Hands): Promise<void> {
  const { step, goTo, find, paste, runTests, buildLog } = hands;
  /** Everything goes over a pull request into master, and from there to the test site (PC-11). */
  const deliver = async (message: string) => {
    assert.match(await commitAndPush(page, message), /^Pushed 1 commit, and pull request #\d+ is open\./);
    await buildLog(page, message, "Passed");
    await mergeAndDeploy(await openRequest(page));
  };
  const studio = page.getByRole("region", { name: "Lanternworks Studio", exact: true });
  const problems = studio.getByRole("tab", { name: /^Problems/ });
  const noErrors = () => studio.getByText("No errors in the code").waitFor();
  const fee = async (amount: string, shown: string) => {
    const browser = await goTo(page, `${TEST_SITE}/wires/${amount}`);
    await browser.getByRole("button", { name: "Reload" }).click();
    await bankPage(page).getByText(shown).first().waitFor();
  };

  await step("Mission 7: the ticket asks for a test, and its link opens a page that is right so far", async () => {
    const tickets = await hands.showTicket(page, MISSION);
    await tickets.getByRole("heading", { name: readMission(content, MISSION).ticket.subject }).waitFor();
    assert.ok((await tickets.getByRole("article").innerText()).includes("add a test for the new limit"));
    await tickets.getByRole("link", { name: "the fee for a wire of $1,000" }).click();
    await bankPage(page).getByText("$15.00").first().waitFor();
    assert.equal((await state(page)).missions[MISSION].problemSeen, true);
    await runTests(page, "All tests passed");
    await hands.ticketStaysOpen(page, MISSION);
  });
  await step("Mission 7: the Packages tab leads to the package's pages, and changes its version in both files", async () => {
    await openTool(page, "Lanternworks Studio");
    await studio.getByRole("tab", { name: "Packages" }).click();
    const rungs = studio.getByRole("region", { name: "Rungs" });
    await page.screenshot({ path: "dist-checks/packages-tab.png" });
    await rungs.getByRole("button", { name: "Release notes" }).click();
    const browser = page.getByRole("region", { name: "Browser", exact: true });
    await browser.getByText("A limit belongs to the rung that begins there.").waitFor();
    await page.screenshot({ path: "dist-checks/release-notes.png" });
    await browser.getByRole("link", { name: "Manual, version 2" }).click();
    await browser.getByRole("heading", { name: "Where it ends" }).waitFor();
    await openTool(page, "Lanternworks Studio");
    await rungs.getByRole("button", { name: "Change to 2.1.0" }).click();
    await studio.getByText("Rungs is now at 2.1.0.").waitFor();
    assert.ok(await rungs.getByRole("button", { name: "In use" }).isDisabled());
    await page.screenshot({ path: "dist-checks/packages-tab-changed.png" });
    await hasFilesOf(page, "only-the-update", BANK.coreProject, BANK.corePackages, BANK.wireFee);
  });
  await step("Mission 7: the new version is still there after a reload, and two old tests fail with it", async () => {
    await page.reload();
    await waitForGame(page);
    await runTests(page, "Tests failed");
    for (const text of ["UpToOneThousandDollarsItIsFifteen", "Expected: 15  But was: 25", "UpToTenThousandDollarsItIsTwentyFive", "Expected: 25  But was: 40"]) {
      await studio.getByText(text).first().waitFor();
    }
    await openFile(page, BANK.wireFee);
    await problems.click();
    await studio.getByText("'Ladder<decimal>.UpTo(decimal, decimal)' is obsolete").first().waitFor();
  });

  /** Types the start of a name over the selection, and takes the suggestion, which comes with the author's words. */
  const take = async (typed: string, name: string, documentation: string) => {
    await page.keyboard.type(typed, { delay: 60 });
    const list = page.locator(".suggest-widget.visible");
    const wanted = list.locator(".monaco-list-row.focused").filter({ has: page.locator(".label-name", { hasText: new RegExp(`^${name}$`) }) });
    await wanted.waitFor();
    await page.locator(".suggest-details").getByText(documentation).first().waitFor();
    if (name === "Above") {
      await page.screenshot({ path: "dist-checks/package-suggestion.png" });
    }
    await page.keyboard.press("Enter");
  };
  await step("Mission 7: the new price list is written with the suggestions", async () => {
    for (const [old, typed, name, documentation, rest] of [
      ["UpTo(1000m, 15m)", "Fr", "From", "belongs to", "(0m, 15m)"],
      ["UpTo(10000m, 25m)", "Ab", "Above", "right after", "(1000m, 25m)"],
      ["Otherwise(40m)", "Ab", "Above", "right after", "(10000m, 40m)"],
    ] as const) {
      await find(page, old);
      await take(typed, name, documentation);
      await page.keyboard.type(rest);
    }
    await noErrors();
    await runTests(page, "All tests passed");
    await find(page, "(10000m, 40m)");
    await page.keyboard.press("ArrowRight");
    await paste(page, "\n            .Until(50000m)");
    await runTests(page, "Tests failed");
    await studio.getByText("OffTheLadderException").first().waitFor();
  });
  await step("Mission 7: a missing fee has to compile in the model too", async () => {
    await openFile(page, BANK.wireFee);
    await find(page, "decimal For(");
    await paste(page, "decimal? For(");
    await find(page, "return PriceList.Find(amount);");
    await paste(page, "decimal fee;\n            return PriceList.TryFind(amount, out fee) ? fee : (decimal?)null;");
    await problems.click();
    await studio.getByText("No overload for method 'ToString' takes 1 arguments").first().waitFor();
    await openFile(page, BANK.wireModel);
    await find(page, 'WireFee.For(amount).ToString("C")');
    await paste(page, 'WireFee.For(amount)?.ToString("C") ?? "Ask the wire desk"');
    await noErrors();
    assert.equal((await workingFiles(page))[BANK.wireModel], answer("solution", BANK.wireModel));
  });
  await step("Mission 7: with the old test on the new price list, everything is right, and only the new test is missing", async () => {
    await runTests(page, "Tests failed");
    await openFile(page, BANK.wireFeeTests);
    await find(page, "75000m");
    await page.keyboard.type("25000m");
    await runTests(page, "All tests passed");
    await hasFilesOf(page, "without-the-limit-test", BANK.wireFeeTests);
    await deliver("TP-1056: Update Rungs, and end the price list");
    await page.getByRole("region", { name: "After the merge" }).getByText("TP-1056 is still open. The test site is right, but the test that the ticket asks for is missing.").waitFor();
    await fee("50000", "Ask the wire desk");
    await onlyTheTestIsMissing(page, hands);
    await page.screenshot({ path: "dist-checks/only-the-test-is-missing.png" });
  });
  await step("Mission 7: a test on one side of the limit is not enough, and one on both sides closes the ticket", async () => {
    const addTest = async (name: string, line: string) => {
      await openFile(page, BANK.wireFeeTests);
      await find(page, "        [Test]");
      await page.keyboard.press("Home");
      await page.keyboard.press("Home");
      await paste(page, `        [Test]\n        public void ${name}()\n        {\n            ${line}\n        }\n\n`);
      await noErrors();
      await runTests(page, "All tests passed");
      await deliver(`TP-1056: ${name}`);
    };
    await addTest("FiftyThousandHasNoFee", "Assert.AreEqual(null, WireFee.For(50000m));");
    await onlyTheTestIsMissing(page, hands);
    await addTest("OneCentLessHasAFee", "Assert.AreEqual(40m, WireFee.For(49999.99m));");
    await ticketCloses(page, MISSION);
    await fee("49999.99", "$40.00");
    await fee("1000", "$15.00");
  });
}

export async function playPackageInRash(page: Page, hands: Hands): Promise<void> {
  const { step, goTo } = hands;
  const tests = "mule tests/CustomerLookup.Tests/CustomerLookup.Tests.csproj";

  await step("Mission 7 in Rash: pack says what there is, and the pages have both manuals", async () => {
    assert.match(await runInRash(page, "pack list"), /Rungs +1\.4\.2 +2\.1\.0 +CustomerLookup\.Core/);
    assert.match(await runInRash(page, "pack show Rungs"), /1\.4\.2 +Mar 11, 2013 +\(this solution\)/);
    const browser = await goTo(page, "rungs.example/docs/1");
    await browser.getByText("This is the manual of an old version.").waitFor();
    await browser.getByRole("link", { name: "version 2", exact: true }).click();
    await browser.getByRole("heading", { name: "Both kinds of limits" }).waitFor();
    await goTo(page, "packhouse.example/packages/rungs");
    await browser.getByRole("heading", { name: "Rungs", exact: true }).waitFor();
    await page.screenshot({ path: "dist-checks/packhouse.png" });
    await goTo(page, "rungs.example/docs/2");
    await browser.getByRole("heading", { name: "Rungs 2: the manual" }).waitFor();
    await browser.getByText("The value for a number. Throws an").scrollIntoViewIfNeeded();
    await page.screenshot({ path: "dist-checks/manual.png" });
  });
  await step("Mission 7 in Rash: an update by hand in one file says what the other one needs", async () => {
    await runInRash(page, `sed -i 's/version="1.4.2"/version="2.1.0"/' ${BANK.corePackages}`);
    assert.match(await runInRash(page, `${tests} || true`), /error PACK02: There is no folder packages\\Rungs\.1\.4\.2, because packages\.config asks for Rungs 2\.1\.0\./);
    await runInRash(page, `git checkout -- ${BANK.corePackages}`);
  });
  await step("Mission 7 in Rash: the update shows up in Git, can be undone, and makes two tests fail", async () => {
    assert.match(await runInRash(page, "pack update Rungs"), /\nRungs 1\.4\.2 -> 2\.1\.0\n/);
    await hasFilesOf(page, "only-the-update", BANK.coreProject, BANK.corePackages);
    assert.match(await runInRash(page, "git diff"), /-.*version="1\.4\.2".*\n\+.*version="2\.1\.0"/);
    assert.match(await runInRash(page, "pack update Rungs 1.4.2 && git status"), /nothing to commit/);
    await runInRash(page, "pack update Rungs");
    const log = await runInRash(page, `${tests} /t:Test || true`);
    assert.match(log, /warning CS0618/);
    assert.equal(log.match(/^ *FAIL /gm)?.length, 2, log);
  });
  await step("Mission 7 in Rash: the solution goes to the server, and the ticket closes", async () => {
    for (const [path, text] of Object.entries(filesOfAnswer(content, MISSION, "solution"))) {
      if ((await workingFiles(page))[path] !== text) {
        await replaceFile(page, path, text);
      }
    }
    await runInRash(page, `${tests} /t:Test`);
    await runInRash(page, 'git checkout -b TP-1056 && git add . && git commit -m "TP-1056: Rungs 2" && git push -u origin TP-1056');
    assert.match(await mergeInRash(page), /If that solves TP-1056, the ticket closes by itself\./);
    await ticketCloses(page, MISSION);
  });
}
