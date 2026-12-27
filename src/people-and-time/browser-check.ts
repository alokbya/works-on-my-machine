// In Chrome: answer a message, ignore the next one until Diane arrives, finish the visit, get a hint after a break, and
// explain the problem to the rubber duck. Then Marcus pastes a command, and explains it.
//   npm run check -- folders people-and-time

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { RunFolderCheck } from "../../checks/folder-browser.ts";
import { send, state, waitForGame } from "../../checks/window-game.ts";
import type { GameState } from "../shared/state.ts";

/** Moves the clock in steps of one real second, and stops early when `until` is true. The page's own clock runs too. */
async function pass(page: Page, minutes: number, until?: (state: GameState) => boolean): Promise<void> {
  for (let minute = 0; minute < minutes; minute++) {
    await page.evaluate(() => {
      const game = window.game as unknown as { advance(realMs: number): void };
      for (let step = 0; step < 10; step++) {
        game.advance(1000);
      }
    });
    if (until?.(await state(page))) {
      return;
    }
  }
  assert.ok(!until, `It did not happen within ${minutes} minutes`);
}

const run: RunFolderCheck = async ({ page, check }) => {
  const deskside = page.getByRole("region", { name: "Deskside" });
  const log = deskside.getByRole("log");
  const replies = deskside.getByRole("group", { name: "Reply to Diane" }).getByRole("button");
  const visit = page.getByRole("region", { name: "Diane is at your desk" });
  const reload = async () => {
    await page.reload();
    await waitForGame(page);
  };

  await check("Messages arrive while Deskside is closed, and opening it shows Diane's question with three replies (PPL-1)", async () => {
    let unread = 0;
    for (let minute = 0; minute < 60 && await replies.count() === 0; minute++) {
      await send(page, { type: "computer/tool-opened", tool: "tickets" });
      await pass(page, 1);
      unread = (await state(page)).people.unreadMessages;
      if (unread > 0) {
        await send(page, { type: "computer/tool-opened", tool: "chat" });
        await deskside.getByRole("button", { name: "Diane Kowalski" }).click();
      }
    }
    assert.ok(unread > 0);
    assert.equal(await replies.count(), 3);
    await page.waitForFunction(() => window.game!.getState().people.unreadMessages === 0);
  });

  await check("A click answers it, and Diane writes back", async () => {
    const reply = await replies.first().textContent();
    await replies.first().click();
    await log.getByText(reply!, { exact: true }).last().waitFor();
    assert.equal(await replies.count(), 0);
    const before = await log.getByRole("article").count();
    await pass(page, 2);
    assert.ok(await log.getByRole("article").count() > before);
  });

  await check("An unanswered question brings her to the desk, also after a reload during her walk (PPL-2)", async () => {
    await send(page, { type: "computer/tool-opened", tool: "tickets" });
    await pass(page, 150, ({ people }) => people.visitor !== null);
    assert.equal((await state(page)).people.visitor!.arrived, false);
    await reload();
    await pass(page, 4, ({ people }) => people.visitor!.arrived);
    await visit.waitFor();
    const { player } = await state(page);
    assert.equal(player.view, "room");
  });

  await check("A pause stops the conversation, and a reload continues it", async () => {
    const choices = visit.getByRole("button");
    await pass(page, 2);
    await choices.nth(2).waitFor();
    const words = await visit.innerText();
    await send(page, { type: "clock/paused" });
    await page.keyboard.press("1");
    await reload();
    await visit.waitFor();
    await pass(page, 5);
    assert.equal(await visit.innerText(), words);
    await send(page, { type: "clock/resumed" });
  });

  await check("The keys 1 to 3 or a click answer her, and then she leaves", async () => {
    await page.keyboard.press("1");
    await visit.getByText("You: ").first().waitFor();
    await pass(page, 2);
    await visit.getByRole("button").nth(1).click();
    await pass(page, 4, ({ people }) => people.visitor === null);
    await visit.waitFor({ state: "detached" });
    await send(page, { type: "player/looked-at", view: "monitor" });
  });

  await check("A break gives one hint, and Deskside keeps it (BRK-1 to BRK-3)", async () => {
    if (!(await state(page)).missions["mission-1"].problemSeen) {
      await send(page, { type: "mission/problem-seen", mission: "mission-1" });
    }
    await send(page, { type: "player/moved-to", place: "coffee-machine" }, { type: "break/finished", kind: "coffee" });
    const hint = await page.evaluate(() => window.game!.missions["mission-1"]!.hints[0]!);
    const thought = page.getByRole("status", { name: "Your thought" });
    await thought.getByText(hint).waitFor();
    await send(page, { type: "player/moved-to", place: "bathroom-stall" }, { type: "player/picked-up", item: "phone" });
    await thought.waitFor({ state: "detached" }); // It would cover the points of the phone game.
    await send(page, { type: "player/put-down" });
    await thought.getByText(hint).waitFor();
    await send(page, { type: "break/finished", kind: "window-loop" });
    assert.equal((await state(page)).missions["mission-1"].hintsGiven, 1);
    await send(page, { type: "player/moved-to", place: "desk" }, { type: "computer/tool-opened", tool: "chat" });
    await deskside.getByRole("button", { name: "Notes to self" }).click();
    await log.getByText(hint).waitFor();
    await send(page, { type: "player/picked-up", item: "duck" });
    await thought.waitFor({ state: "detached" }); // The duck gives no hints, and must not seem to.
    await send(page, { type: "player/put-down" });
    await thought.waitFor();
    await pass(page, 4);
    assert.equal(await thought.count(), 0);
  });

  await check("The player explains the problem to the duck, and notices something at the end (OFF-8)", async () => {
    await send(page, { type: "player/moved-to", place: "desk" }, { type: "player/picked-up", item: "duck" });
    const talk = page.getByRole("region", { name: "Talking to the rubber duck" });
    const say = talk.getByRole("button", { name: "Say it" });
    for (const [question, sentence] of [["What should happen?", "The page opens."], ["What happens instead?", "It crashes. <b>Hard.</b>"]] as const) {
      await talk.getByLabel(question).waitFor();
      await page.keyboard.type(sentence); // The field has the focus by itself.
      await page.keyboard.press("Enter");
      await talk.getByText(sentence).waitFor();
      await pass(page, 1);
    }
    await reload();
    await talk.getByText("It crashes. <b>Hard.</b>").waitFor();
    await talk.getByLabel("What do you know for sure").fill("Not much.");
    await say.click();
    await pass(page, 1);
    const thought = talk.locator('[data-who="thought"]');
    await thought.waitFor();
    assert.ok((await thought.innerText()).length > 20);
    await page.keyboard.press("Enter"); // "Back to work" has the focus now.
    await talk.waitFor({ state: "detached" });
    assert.equal((await state(page)).player.view, "monitor");
  });

  await check("Walking up to Marcus starts a short talk", async () => {
    await send(page, { type: "player/moved-to", place: "walking" }, { type: "player/approached", person: "marcus" });
    const talk = page.getByRole("region", { name: "Talking to Marcus" });
    await pass(page, 1);
    await talk.getByRole("button", { name: "I'm stuck" }).click();
    await talk.getByText("You: ").waitFor();
    await send(page, { type: "player/moved-to", place: "coffee-machine" });
    await talk.waitFor({ state: "detached" });
  });

  await check("Marcus pastes a command from his terminal, which can be copied, and explains it (PPL-6)", async () => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await send(page, { type: "player/moved-to", place: "walking" }, { type: "player/approached", person: "marcus" });
    const talk = page.getByRole("region", { name: "Talking to Marcus" });
    await pass(page, 1);
    await talk.getByRole("button", { name: "Is there a command for that?" }).waitFor();
    await page.keyboard.press("2");
    await talk.getByText("You: ").waitFor();
    await pass(page, 5);
    await send(page, { type: "player/moved-to", place: "desk" }, { type: "computer/tool-opened", tool: "chat" });
    await deskside.getByRole("navigation").getByRole("button", { name: /Marcus/ }).click();
    const command = log.locator("code").last();
    const text = await command.innerText();
    assert.match(text, /^rk "SELECT .+"$/);
    await log.getByRole("button", { name: "Copy" }).last().click();
    await log.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text);

    const ask = deskside.getByRole("group", { name: "Ask Marcus" });
    await ask.getByRole("button", { name: "Which part do I change?" }).click();
    await ask.waitFor({ state: "detached" });
    await deskside.getByText("Marcus is typing").waitFor();
    await pass(page, 2);
    await log.getByText(/^WHERE picks the rows/).waitFor();
    await ask.getByRole("button", { name: "Is there a command for that?" }).waitFor();
    assert.equal(await ask.getByRole("button").count(), 1);
  });
};
export default run;
