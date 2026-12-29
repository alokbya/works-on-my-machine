// The player reviews coworkers' pull requests in Chrome (PC-14, PPL-8): once with the buttons, once in Rash, and once not
// at all. The names and messages of this check never say which pull requests have a mistake: the owner plays the game.
// The pictures it takes are in dist-checks/reviews.
//   npm run check -- reviews

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { CONCERNS, type CoworkerRequest, nameOfRequest } from "../src/shared/coworker-requests.ts";
import { PEOPLE } from "../src/shared/people.ts";
import { openSite, withPlainOffice } from "./browser-page.ts";
import { readCoworkerRequests } from "./coworker-request-format.ts";
import { readContent } from "./files.ts";
import { openTool, runInRash } from "./play.ts";
import { createReport } from "./report.ts";
import { letPass, passUntil, send, startWork, state, waitForGame } from "./window-game.ts";

const requests = readCoworkerRequests(readContent());
const all = Object.values(requests);
const programs = [...new Set(all.map(({ repository }) => repository))].sort();
/** Two days with different pull requests, so that each of them is reviewed once. */
const days = [0, 1].map((index) => programs.map((program) => all.filter(({ repository }) => repository === program)[index]!));

const { check, finish } = createReport();
const site = withPlainOffice(await openSite("dist-checks/game"));

const progressOf = async (page: Page, { id }: CoworkerRequest) => (await state(page)).coworkerRequests!.find((request) => request.id === id)!;
const isAt = (page: Page, request: CoworkerRequest, status: "open" | "merged") => async () => (await progressOf(page, request)).status === status;

async function visitor(name: string, today: readonly CoworkerRequest[], play: (page: Page, picture: (file: string) => Promise<unknown>) => Promise<void>): Promise<void> {
  const { page, problems } = await site.visit({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(15_000);
  const picture = (file: string) => page.screenshot({ path: `dist-checks/reviews/${name}-${file}.png` });
  try {
    await page.addInitScript((ids) => { window.todaysCoworkerRequests = ids; }, today.map(({ id }) => id));
    await page.goto(site.url);
    await waitForGame(page);
    await startWork(page);
    await send(page, { type: "player/moved-to", place: "desk" });
    await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
    await play(page, picture);
  } catch (error) {
    await picture("failed").catch(() => {});
    await check(`${name}: stopped early`, () => { throw error; });
  }
  await check(`${name}: no errors, blocked files or requests to other sites`, () => assert.deepEqual(problems, []));
  await page.context().close();
}

/** One review with the buttons, from the chat to the merge. */
async function reviewWithButtons(page: Page, request: CoworkerRequest, picture: (file: string) => Promise<unknown>): Promise<void> {
  const { number, title } = request;
  const browser = page.getByRole("region", { name: "Browser", exact: true });
  const review = browser.getByRole("region", { name: "Your review" });
  const comments = browser.getByRole("list", { name: "Comments" });
  const [path] = Object.keys(request.after).filter((file) => request.before[file] !== undefined) as [string];
  const changes = browser.getByRole("region", { name: `Changes in ${path}` });
  const name = nameOfRequest(request);
  const other = PEOPLE[request.author === "marcus" ? "sam" : "marcus"].name;
  const reviewers = async () => (await browser.getByRole("region", { name: "Reviewers" }).getByRole("listitem").allInnerTexts()).map((text) => text.replace(/\s+/g, " "));
  /** Lines with code that everybody sees at first. */
  const lines = async () => (await changes.getByRole("button", { name: /^Line \d+$/ }).allInnerTexts()).map(Number);

  await check(`${name}: its author asks in the chat, and the address there opens the page`, async () => {
    await passUntil(page, isAt(page, request, "open"));
    await send(page, { type: "player/looked-at", view: "monitor" });
    const chat = await openTool(page, "Deskside");
    await chat.getByRole("navigation").getByRole("button", { name: request.author === "marcus" ? /Marcus/ : /Sam/ }).click();
    await picture(`${number}-1-chat`);
    await chat.getByRole("button", { name: `git.thirdprairie.example/${request.repository}/pulls/${number}`, exact: true }).click();
    await browser.getByRole("heading", { name: `${title} #${number}` }).waitFor();
    assert.deepEqual(await reviewers(), [`${other} Nothing yet`, "Alex (you) If you like"]);
    assert.ok(await review.getByRole("button", { name: "Send remarks" }).isDisabled());
    await picture(`${number}-2-page`);
  });
  await check(`${name}: a press on a line opens the short list, and Escape closes it`, async () => {
    const [first] = await lines();
    await changes.getByRole("button", { name: `Line ${first}`, exact: true }).press("Enter");
    const list = browser.getByRole("group", { name: `What worries you about line ${first}?` });
    assert.deepEqual((await list.getByRole("button").allInnerTexts()).slice(0, -1), Object.values(CONCERNS));
    await picture(`${number}-3-concerns`);
    await page.keyboard.press("Escape");
    await list.waitFor({ state: "detached" });
    assert.equal(await page.getByRole("region", { name: "Browser", exact: true }).count(), 1);
  });
  await check(`${name}: remarks wait below their lines until they are sent, also after a reload, and can be taken back`, async () => {
    const some = (await lines()).slice(0, 3);
    for (const line of some.slice(0, 2)) {
      await changes.getByRole("row").filter({ has: page.getByRole("button", { name: `Line ${line}`, exact: true }) }).locator("td").last().click();
      await browser.getByRole("group", { name: `What worries you about line ${line}?` }).getByRole("button", { name: CONCERNS.exposed }).click();
    }
    await review.getByRole("button", { name: "Send 2 remarks" }).waitFor();
    assert.equal(await changes.getByText(`You: ${CONCERNS.exposed}`).count(), 2);
    await page.waitForTimeout(600); // The game saves a moment later.
    await page.reload();
    await waitForGame(page);
    await review.getByRole("button", { name: "Take back" }).first().click();
    await review.getByRole("button", { name: "Send 1 remark" }).waitFor();
    assert.equal((await progressOf(page, request)).review, undefined);
    await picture(`${number}-4-remark`);
  });
  await check(`${name}: the whole file has more lines to press`, async () => {
    const before = (await lines()).length;
    await browser.getByRole("button", { name: "Show the whole file" }).first().click();
    assert.ok((await lines()).length >= before);
    assert.equal((await lines()).length, request.after[path]!.split("\n").filter((line) => line.trim()).length);
    await browser.getByRole("button", { name: "Show only the changes" }).click();
  });
  await check(`${name}: after the review everybody answers, and it is merged`, async () => {
    await page.evaluate(() => {
      const reasons: string[] = [];
      window.game!.listen((event) => { event.type === "opinion/changed" && reasons.push(event.reason); });
      Object.assign(window, { reasons });
    });
    await review.getByRole("button", { name: "Send 1 remark" }).click();
    await review.getByText(`You have reviewed ${name}.`).waitFor();
    assert.equal(await changes.getByRole("button", { name: /^Line \d+$/ }).count(), 0);
    await comments.getByText(CONCERNS.exposed).waitFor();
    await passUntil(page, isAt(page, request, "merged"), 15);
    await comments.getByText(/ merged it into master/).waitFor();
    const { correctedAt, comments: said } = await progressOf(page, request);
    assert.equal(await comments.getByRole("listitem").count(), 1 + said.length + (correctedAt === undefined ? 0 : 1) + 1);
    assert.equal(await browser.getByRole("group", { name: "Which version" }).count(), correctedAt === undefined ? 0 : 1);
    assert.deepEqual(await reviewers(), [`${other} Approved`, "Alex (you) Sent 1 remark"]);
    if (correctedAt !== undefined) {
      await browser.getByRole("button", { name: "The first version" }).click();
      await changes.waitFor();
    }
    // The answers that this check gives Diane count, and she remembers a "nearly done". A remark that is not the mistake does not.
    const reasons = await page.evaluate(() => (window as unknown as { reasons: string[] }).reasons);
    assert.deepEqual(reasons.filter((reason) => !/^(Answered diane|Said "nearly done")/.test(reason)), []);
    await comments.scrollIntoViewIfNeeded();
    await picture(`${number}-5-merged`);
  });
  await check(`${name}: the list has it below the player's own`, async () => {
    await browser.getByRole("button", { name: "Hitching Post" }).click();
    const entry = browser.getByRole("region", { name: "From the others" }).getByRole("listitem").filter({ hasText: `#${number} ${title}` });
    await entry.getByText("Merged", { exact: true }).waitFor();
    await entry.getByText(/reviewed by you/).waitFor();
    await picture(`${number}-6-list`);
  });
}

const [first, second] = days as [CoworkerRequest[], CoworkerRequest[]];
await Promise.all([
  visitor("buttons", first, async (page, picture) => {
    for (const request of first) {
      await reviewWithButtons(page, request, picture);
    }
  }),
  visitor("rash", second, async (page, picture) => {
    for (const request of second) {
      const { number } = request;
      const name = nameOfRequest(request);
      await check(`${name}: the same with the commands of Rash`, async () => {
        await passUntil(page, isAt(page, request, "open"));
        await send(page, { type: "player/looked-at", view: "monitor" });
        assert.match(await runInRash(page, "hitch list"), new RegExp(`From the others:[^]*#${number} +open +${request.repository} `));
        const diff = await runInRash(page, `hitch diff ${number}`);
        const [, line] = /^ +(\d+) \+ \S/m.exec(diff.slice(diff.indexOf("src/"))) ?? [];
        const [, file] = /^(\S+\/)+(\S+)$/m.exec(diff.slice(diff.indexOf("src/")))?.slice(1) ?? [];
        assert.ok(line && file, diff);
        assert.match(await runInRash(page, `hitch comment ${number}`), /1 {2}This gives a wrong result[^]+6 {2}/);
        await runInRash(page, `hitch comment ${number} ${file}:${line} 6`);
        await picture(`${number}-1-comment`);
        assert.match(await runInRash(page, `hitch approve ${number}`), new RegExp(`You approved ${request.repository} #${number}, with 1 remark\\.`));
        await runInRash(page, `hitch approve ${number}`, "fail");
        await passUntil(page, isAt(page, request, "merged"), 15);
        assert.match(await runInRash(page, `hitch show ${number}`), /Alex, Tue[^]+merged it, Tue/);
        await picture(`${number}-2-show`);
      });
      await check(`${name}: its author says in the chat when there is something to read`, async () => {
        const chat = await openTool(page, "Deskside");
        await chat.getByRole("navigation").getByRole("button", { name: request.author === "marcus" ? /Marcus/ : /Sam/ }).click();
        const links = chat.getByRole("button", { name: `git.thirdprairie.example/${request.repository}/pulls/${number}`, exact: true });
        await passUntil(page, async () => await links.count() === 2, 15);
      });
    }
  }),
  visitor("nobody", first, async (page, picture) => {
    await check("A player who reviews nothing loses nothing, and at 5 pm everything is merged", async () => {
      await passUntil(page, isAt(page, first[1]!, "open"), 420);
      const last = await state(page);
      await letPass(page, 17 * 60 - last.clock.minutes + 0.2);
      await page.getByRole("button", { name: /^Stay late/ }).click();
      assert.deepEqual((await state(page)).coworkerRequests!.map(({ status, review }) => [status, review]), first.map(() => ["merged", undefined]));
      const browser = await openTool(page, "Browser");
      await browser.getByLabel("Address").fill(`git.thirdprairie.example/${first[1]!.repository}/pulls/${first[1]!.number}`);
      await browser.getByLabel("Address").press("Enter");
      await browser.getByText(/is merged\. Somebody else was faster, and that's fine\./).waitFor();
      await picture("merged");
    });
  }),
]);

await site.close();
finish();
