// Marcus wants a change before he approves, and tickets that are closed before the merge (PC-11). Once with the buttons, and
// once with Rash. checks/missions.ts runs both.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { readMission } from "../src/shared/formats/mission.ts";
import type { MissionId } from "../src/shared/missions.ts";
import { notMerged, reopened } from "../src/people-and-time/words/pull-requests.ts";
import { lookedAgain, requestedChanges } from "../src/people-and-time/words/requested-changes.ts";
import { filesOfAnswer } from "./answers.ts";
import { BANK } from "./bank-files.ts";
import { readContent } from "./files.ts";
import { askedInBrowser, BUILD_MS, commitAndPush, mergeAndDeploy, mergeInRash, openRequest, openTool, replaceFile, runInRash, showInRash, ticketCloses } from "./play.ts";
import { letPass, state } from "./window-game.ts";

type Step = (name: string, action: () => Promise<void>) => Promise<void>;

const content = readContent();
const numberOf = (mission: MissionId) => readMission(content, mission).ticket.number;
const progressOf = async (page: Page, mission: MissionId) => (await state(page)).missions[mission];
const opinionOf = async (page: Page) => (await state(page)).people.opinion;

/** Writes an answer into the working files, with something in one of them that Marcus will not like. */
async function write(page: Page, mission: MissionId, id: string, path: string, change: (text: string) => string): Promise<void> {
  const files = { ...filesOfAnswer(content, mission, id) };
  const changed = change(files[path]!);
  assert.notEqual(changed, files[path]);
  const now = await page.evaluate(() => window.game!.services.repository.workingFiles());
  for (const [file, text] of Object.entries({ ...files, [path]: changed })) {
    if (now[file] !== text) {
      await replaceFile(page, file, text);
    }
  }
}
const withOutput = (text: string) => text.replace("            Number =", "            System.Console.WriteLine(\"Here\");\n            Number =");
/** No test ever gets into this catch. */
const withCatch = (text: string) => text.replace("            return inMonth", "            try { int.Parse(\"1\"); }\n            catch (FormatException)\n            {\n                return 0m;\n            }\n\n            return inMonth");
const withDate = (text: string) => `${text}\nexport const example = "2015-10-28";\n`;

const inBrowser = (text: string, values: Readonly<Record<string, string>>) => Object.entries(values).reduce((all, [word, value]) => all.replaceAll(`[${word}]`, value), text);

/** The messages in which somebody asks why a closed ticket is not merged, or says why it is open again. */
async function heardAbout(page: Page, mission: MissionId, texts: readonly string[]): Promise<number> {
  const chat = await openTool(page, "Deskside");
  let count = 0;
  for (const name of [/Diane/, /Marcus/, /Gwen/, /Sam/]) {
    await chat.getByRole("navigation").getByRole("button", { name }).click();
    for (const text of texts) {
      count += await chat.getByRole("log").getByText(inBrowser(text, { ticket: numberOf(mission) }), { exact: true }).count();
    }
  }
  return count;
}

async function waitToHear(page: Page, mission: MissionId, texts: readonly string[]): Promise<void> {
  for (let minute = 0; minute < 30 && await heardAbout(page, mission, texts) === 0; minute++) {
    await letPass(page, 1);
  }
  assert.equal(await heardAbout(page, mission, texts), 1);
}
const asksAboutMerge = notMerged.map(({ text }) => text);

export async function playChangesWithButtons(page: Page, step: Step): Promise<void> {
  const browser = page.getByRole("region", { name: "Browser", exact: true });
  const studio = page.getByRole("region", { name: "Lanternworks Studio", exact: true });
  const comments = browser.getByRole("list", { name: "Comments" });
  const merge = browser.getByRole("button", { name: "Merge into master" });
  const picture = (name: string) => page.screenshot({ path: `dist-checks/requested-changes/${name}.png` });
  const closeEarly = async (mission: MissionId) => {
    const tickets = await openTool(page, "Tickets");
    await tickets.getByRole("navigation").getByRole("button", { name: numberOf(mission) }).click();
    await tickets.getByText("You can also close it now.").waitFor();
    await tickets.getByRole("button", { name: "Close ticket", exact: true }).click();
    await tickets.getByText(/^Closed at .+ Your fix is not on the test site yet\. It counts after the merge/).waitFor();
    await tickets.getByRole("navigation").getByRole("button", { name: numberOf(mission) }).getByText("Closed", { exact: true }).waitFor();
    const { status, closedEarly } = await progressOf(page, mission);
    assert.deepEqual([status, closedEarly], ["open", true]);
  };

  await step("Marcus asks for a change before he approves, and the merge waits for an answer", async () => {
    await write(page, "mission-1", "fix", BANK.accountRow, withOutput);
    assert.match(await commitAndPush(page, "TP-1042: Show Open for open accounts"), /pull request #1 is open/);
    await openRequest(page);
    const asked = askedInBrowser(browser);
    await asked.waitFor({ timeout: BUILD_MS });
    assert.match(await asked.innerText(), /AccountRow\.cs, line 10[^]+Console\.WriteLine is still in line 10\./);
    assert.deepEqual(await asked.getByRole("button").allInnerTexts(), requestedChanges["debug output"]!.reasons.map(({ text }) => text));
    await browser.getByText(/^Build #\d+ passed\.$/).waitFor({ timeout: BUILD_MS });
    await browser.getByText("Marcus asks for a change.", { exact: true }).waitFor();
    assert.ok(await merge.isDisabled());
    await picture("1-asks");
    await openTool(page, "Lanternworks Studio");
    await studio.getByRole("tab", { name: "Git" }).click();
    const inStudio = studio.getByRole("region", { name: "Pull request #1" });
    await inStudio.getByText("Marcus asks for a change. Push one to TP-1042, or say why it stays as it is.").waitFor();
    await inStudio.getByRole("button", { name: "It only runs on my computer." }).waitFor();
    assert.ok(await inStudio.getByRole("button", { name: "Merge", exact: true }).isDisabled());
    await picture("2-asks-in-studio");
  });
  await step("The player makes the change, he looks again and approves, and the ticket closes", async () => {
    await replaceFile(page, BANK.accountRow, filesOfAnswer(content, "mission-1", "fix")[BANK.accountRow]!);
    assert.match(await commitAndPush(page, "Leave out what helped to find it"), /Pull request #1 has the new version/);
    await openRequest(page);
    await comments.getByText(new RegExp(lookedAgain.map((text) => text.replace(/[.?]/g, "\\$&")).join("|"))).waitFor({ timeout: BUILD_MS });
    assert.equal(await askedInBrowser(browser).count(), 0);
    await picture("3-approved");
    await mergeAndDeploy(browser);
    await ticketCloses(page, "mission-1");
  });
  await step("A reason that is not true costs a little of the team's opinion, and he approves anyway", async () => {
    await write(page, "mission-2", "fix", BANK.statement, withCatch);
    assert.match(await commitAndPush(page, "TP-1047: Count the last day of the month"), /pull request #2 is open/);
    await openRequest(page);
    await askedInBrowser(browser).waitFor({ timeout: BUILD_MS });
    const opinion = await opinionOf(page);
    const [reason] = requestedChanges.swallowed!.reasons;
    await askedInBrowser(browser).getByRole("button", { name: reason.text }).click();
    await comments.getByText(reason.caught!).waitFor({ timeout: BUILD_MS });
    await browser.getByText("Marcus Obi approved the change.").waitFor();
    await picture("4-caught");
    assert.equal(await opinionOf(page), opinion - 2);
  });
  await step("The ticket can be closed before the merge, and counts after it", async () => {
    await closeEarly("mission-2");
    await picture("5-closed-early");
    const opinion = await opinionOf(page);
    await openRequest(page);
    await mergeAndDeploy(browser);
    await ticketCloses(page, "mission-2");
    assert.equal(await opinionOf(page), opinion + 6);
    await browser.getByText("TP-1047 is closed.").waitFor();
  });
  await step("A fair reason costs nothing", async () => {
    await write(page, "mission-3", "without-branch", BANK.customerList, withDate);
    await commitAndPush(page, "TP-1051: Show when we last contacted a customer");
    await openRequest(page);
    await askedInBrowser(browser).waitFor({ timeout: BUILD_MS });
    const opinion = await opinionOf(page);
    const [, reason] = requestedChanges["fixed value"]!.reasons;
    await openTool(page, "Lanternworks Studio");
    await studio.getByRole("region", { name: /^Pull request #/ }).getByRole("button", { name: reason.text }).click();
    await openTool(page, "Browser");
    await comments.getByText(reason.answer).waitFor({ timeout: BUILD_MS });
    assert.equal(await opinionOf(page), opinion);
    assert.ok(await merge.isDisabled(), "Sam changed the same lines");
  });
  await step("Nobody merges the last one, so somebody asks about it, once", async () => {
    await closeEarly("mission-3");
    await waitToHear(page, "mission-3", asksAboutMerge);
    await picture("6-somebody-asks");
    await letPass(page, 25);
    assert.equal(await heardAbout(page, "mission-3", asksAboutMerge), 1);
  });
  await step("The player can go home, but the ticket is open again on Wednesday, and does not count", async () => {
    await page.getByRole("button", { name: "Go home" }).click();
    const question = page.getByRole("region", { name: "Go home" });
    await question.getByText("Every ticket is closed. Marcus reads your open pull request early tomorrow. Go home?").waitFor();
    await picture("7-go-home");
    await question.getByRole("button", { name: "Go home" }).click();
    const line = page.getByText("One ticket said that it was closed. I've opened it again, because the problem hadn't heard about it.");
    await page.getByText(/Marcus has been here since seven/).waitFor({ state: "detached", timeout: BUILD_MS });
    for (let press = 0; press < 60 && !await line.isVisible(); press++) {
      await page.keyboard.press("Space");
      await page.waitForTimeout(200);
    }
    await line.waitFor({ timeout: 1000 });
    await picture("8-standup");
    const { status, closedEarly } = await progressOf(page, "mission-3");
    assert.deepEqual([status, closedEarly], ["open", false]);
    const stage = async () => (await state(page)).story.stage;
    for (let press = 0; press < 80 && await stage() !== "score"; press++) {
      await page.keyboard.press(await page.getByRole("group", { name: "Your update" }).isVisible() ? "1" : "Space");
      await page.waitForTimeout(150);
    }
    assert.equal((await state(page)).story.score?.tickets, 40);
  });
}

export async function playChangesInRash(page: Page, step: Step): Promise<void> {
  const push = async (mission: MissionId, id: string, path: string, change: (text: string) => string) => {
    const number = numberOf(mission);
    await runInRash(page, `git checkout -b ${number}`);
    await write(page, mission, id, path, change);
    await runInRash(page, `git add -A && git commit -m "${number}: Solve it" && git push -u origin ${number}`);
    return showInRash(page, /asks for a change/);
  };
  const backToMaster = () => runInRash(page, "git checkout master && git pull");

  await step("hitch shows the change that Marcus asks for, and a push is the answer", async () => {
    assert.match(await push("mission-1", "fix", BANK.accountRow, withOutput), /AccountRow\.cs, line 10[^]+ {4}1 {2}It only runs on my computer\.[^]+Answer with: hitch reply 1 1/);
    assert.match(await runInRash(page, "hitch merge", "fail"), /hitch: Marcus asks for a change\. Push one to TP-1042, or say why it stays as it is\./);
    await runInRash(page, `sed -i '/Console.WriteLine/d' ${BANK.accountRow} && git commit -am "Leave out what helped to find it" && git push`);
    assert.doesNotMatch(await showInRash(page, /Ready: hitch merge/), /Answer with/);
    assert.match(await mergeInRash(page), /the ticket closes by itself/);
    await ticketCloses(page, "mission-1");
    await backToMaster();
  });
  await step("hitch reply gives a false reason, and hitch ticket close closes the ticket before the merge", async () => {
    await push("mission-2", "fix", BANK.statement, withCatch);
    const opinion = await opinionOf(page);
    assert.match(await runInRash(page, "hitch ticket close"), /TP-1047 is closed\.\nYour fix is not on test\.thirdprairie\.example yet\. It counts after the merge/);
    assert.match(await runInRash(page, "hitch ticket"), /TP-1042 {2}Closed[^]+TP-1047 {2}Closed/);
    assert.match(await runInRash(page, "hitch reply 1"), /You: A test covers that case\./);
    assert.match(await showInRash(page, /Ready: hitch merge/), /none of them ever gets into the catch/);
    assert.equal(await opinionOf(page), opinion - 2);
    assert.match(await mergeInRash(page), /If that solves TP-1047, the ticket stays closed\./);
    await ticketCloses(page, "mission-2");
    await backToMaster();
  });
  await step("A ticket that is closed before the merge makes somebody ask, and opens again when the merged code does not solve it", async () => {
    await runInRash(page, "git checkout -b TP-1051");
    const now = await page.evaluate((path) => window.game!.services.repository.workingFiles().then((files) => files[path]!), BANK.customerPage);
    await replaceFile(page, BANK.customerPage, withDate(now));
    await runInRash(page, 'git commit -am "TP-1051: Not much" && git push -u origin TP-1051');
    await showInRash(page, /asks for a change/);
    const opinion = await opinionOf(page);
    await runInRash(page, "hitch reply 2 && hitch ticket close TP-1051");
    await waitToHear(page, "mission-3", asksAboutMerge);
    assert.equal(await opinionOf(page), opinion);
    await mergeInRash(page);
    await page.waitForFunction(() => window.game!.getState().missions["mission-3"].closedEarly === false, undefined, { timeout: BUILD_MS });
    assert.match(await runInRash(page, "hitch ticket"), /TP-1051 {2}Open/);
    assert.match(await runInRash(page, "hitch ticket close", "fail"), /the problem is still there/);
    await waitToHear(page, "mission-3", reopened["not solved"]);
    assert.equal((await progressOf(page, "mission-3")).status, "open");
  });
}
