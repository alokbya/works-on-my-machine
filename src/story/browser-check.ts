// Plays the story in Chrome from the commute to the score: once with the keyboard only, once with the mouse only, and
// with a compiler that loads slowly or not at all. Every scene is reloaded in the middle.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { RunFolderCheck } from "../../checks/folder-browser.ts";
import { send, state, waitForGame } from "../../checks/window-game.ts";
import { MISSION_IDS, type MissionId } from "../shared/missions.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import type { StoryState } from "./state.ts";

/** What the running game has next to its interface for folders. */
interface Inside {
  advance(realMs: number): void;
  ownData(id: "story"): { getState(): StoryState; setState(next: StoryState): void };
}

const LONG_NAME = "Maximiliana Featherstonehaugh-Cholmondeley";

const stage = async (page: Page) => (await state(page)).story.stage;
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const storyPanel = (page: Page, label: string) => page.getByRole("region", { name: label, exact: true });
const scene = (page: Page) => page.locator("ol[aria-label='Scenes'] [aria-current='step']").getAttribute("aria-label");

/** Moves the story's clock without waiting for it. */
const passMinutes = (page: Page, minutes: number) =>
  page.evaluate((ms) => (window.game as unknown as Inside).advance(ms), minutes * REAL_MS_PER_STORY_MINUTE);

async function reload(page: Page): Promise<void> {
  await page.reload();
  await waitForGame(page);
}

/**
 * Puts the commute at a moment, as if the player had reloaded there. Choose one shortly before the moment that a check
 * waits for: without a graphics card, the 3D office behind the scenes leaves only a few pictures per second.
 */
async function commuteAt(page: Page, seconds: number): Promise<void> {
  await page.evaluate((commuteMs) => {
    const own = (window.game as unknown as Inside).ownData("story");
    own.setState({ ...own.getState(), commuteMs });
  }, seconds * 1000);
  await reload(page);
}

/** The words on the panel at the bottom, without the button. */
const line = (page: Page, label: string) => storyPanel(page, label).locator("[aria-live]").innerText();

/** Reloads, and fails if the player then sees something else. */
async function sameAfterReload(page: Page, read: () => Promise<string>): Promise<void> {
  const before = await read();
  await reload(page);
  assert.equal(await read(), before);
}

/** Goes on until the choice is there. Returns everything that was said. */
async function listen(page: Page, label: string, goOn: () => Promise<void>, until: () => Promise<boolean>): Promise<string> {
  const heard: string[] = [];
  for (let step = 0; step < 20 && !await until(); step++) {
    heard.push(await line(page, label));
    await goOn();
  }
  assert.ok(await until(), "The conversation did not end");
  return heard.join("\n");
}

const written = (page: Page): Promise<MissionId[]> =>
  page.evaluate((ids) => ids.filter((id) => window.game!.missions[id]), MISSION_IDS);

/** Everything on the panel is inside the view. */
async function fits(page: Page, label: string): Promise<void> {
  const box = (await storyPanel(page, label).boundingBox())!;
  const { width, height } = page.viewportSize()!;
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, `"${label}" does not fit: ${JSON.stringify(box)}`);
  const cutOff = await storyPanel(page, label).evaluate((panel) => panel.scrollWidth > panel.clientWidth + 1 || panel.scrollHeight > panel.clientHeight + 1);
  assert.equal(cutOff, false, `"${label}" is cut off`);
}

const run: RunFolderCheck = async ({ page: working, site, check }) => {
  async function visitor(name: string, action: (page: Page) => Promise<void>, prepare?: (page: Page) => Promise<void>): Promise<void> {
    const { page, problems } = await site.visit({ viewport: { width: 1366, height: 768 } });
    page.setDefaultTimeout(45_000); // The checks of all folders run at once, and one page can then take 20 seconds to start.
    try {
      await prepare?.(page);
      await page.goto(site.url);
      await waitForGame(page);
      await action(page);
    } catch (error) {
      await check(`${name}: stopped early`, () => { throw error; });
    }
    await check(`${name}: no errors`, () => assert.deepEqual(problems, []));
    await page.context().close();
  }

  await check("While the player works, the story is not on the screen", async () => {
    assert.equal(await working.locator("main > div").last().innerText(), "");
  });

  await Promise.all([
    visitor("keyboard", async (page) => {
      await check("The commute goes on by itself, stops during a pause, and comes back after a reload (DAY-1)", async () => {
        assert.equal(await scene(page), "The bike ride");
        await commuteAt(page, 9.8);
        await page.waitForFunction(() => document.querySelector("[aria-current='step']")?.getAttribute("aria-label") === "The bike rack");
        await button(page, "Pause").click();
        // How far each scene is, in whole percent.
        await sameAfterReload(page, () => page.locator("ol[aria-label='Scenes'] i").evaluateAll((bars) =>
          bars.map((bar) => Math.round(parseFloat((bar as HTMLElement).style.width))).join()));
        assert.equal(await scene(page), "The bike rack");
        await button(page, "Continue").click();
        await page.locator("body").press("Shift"); // The mouse is not used from here on.
      });
      await check("Space skips the commute when the compiler is ready", async () => {
        await button(page, /Skip to your desk/).waitFor({ timeout: 60_000 });
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.keyboard.press("Space");
        assert.equal(await stage(page), "signature");
      });
      await check("The signature form asks for a name, and keeps a half finished one after a reload (DAY-3)", async () => {
        await page.keyboard.press("Enter");
        await page.getByText("Enter a name.").waitFor();
        await page.keyboard.type("Alex Riv");
        await reload(page);
        await page.keyboard.press("End");
        await page.keyboard.type("era");
        assert.equal(await page.getByLabel("Full name").inputValue(), "Alex Rivera");
        await page.getByText("“Alex is new. They are at their desk, so go and say hi to them.”").waitFor();
        await page.keyboard.press("Tab");
        await page.keyboard.type("Lex");
        await reload(page);
        await page.getByText("“Lex is new. They are at their desk, so go and say hi to them.”").waitFor();
        await page.getByLabel("Preview").getByText("Alex Rivera", { exact: true }).waitFor();
        await page.keyboard.press("Enter");
        const { name, fullName, pronouns } = (await state(page)).player;
        assert.deepEqual([name, fullName, pronouns], ["Lex", "Alex Rivera", { subject: "they", object: "them", possessive: "their", verbs: "plural" }]);
      });
      await check("The first standup: the same line after a reload, and the introduction counts after the reactions (STU-1)", async () => {
        const read = () => line(page, "First standup");
        await page.keyboard.press("Space");
        await page.keyboard.press("Enter");
        assert.match(await read(), /Gwen Larkin/);
        await sameAfterReload(page, read);
        const heard = await listen(page, "First standup", () => page.keyboard.press("Enter"), () => page.getByRole("group", { name: "Your introduction" }).isVisible());
        assert.match(heard, /And Lex starts writing code today\. You all know them from training\. They have the customer lookup app/);
        await page.keyboard.press("Enter"); // Chooses nothing.
        assert.ok(await page.getByRole("group", { name: "Your introduction" }).isVisible());
        await reload(page);
        await page.keyboard.press("2");
        assert.match(await read(), /I'll probably have questions\./);
        await page.keyboard.press("Space");
        await sameAfterReload(page, read);
        assert.equal(await stage(page), "first-standup");
        await listen(page, "First standup", () => page.keyboard.press("Space"), async () => await stage(page) === "work");
        const { missions, people, story } = await state(page);
        assert.deepEqual([missions["mission-1"].status, people.opinion, story.introduction], ["open", 52, "modest"]);
      });
      await check("Opening the page that the mission names counts as seeing the problem, and every ticket is followed by the next", async () => {
        const { event, path } = await page.evaluate(() => window.game!.missions["mission-1"]!.problemSeenWhen[0]!);
        await send(page, event === "code/file-opened" ? { type: event, path } : { type: event, path, crashed: true });
        assert.equal((await state(page)).missions["mission-1"].problemSeen, true);
        const missions = await written(page);
        for (const mission of missions) {
          assert.equal((await state(page)).missions[mission].status, "open");
          await send(page, { type: "site/deployed", commit: mission, solved: missions }, { type: "mission/ticket-closed", mission });
        }
      });
      await check("At 5 pm a key that the player was just typing chooses nothing, and the choice survives a reload (DAY-8)", async () => {
        await passMinutes(page, 500);
        assert.equal(await stage(page), "five-pm");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Space");
        await reload(page);
        await storyPanel(page, "5 pm").waitFor();
        assert.equal(await stage(page), "five-pm");
        await button(page, /^Stay late/).and(page.locator(":enabled")).waitFor();
        await page.keyboard.press("Tab");
        await page.keyboard.press("Enter");
        assert.equal(await stage(page), "late");
      });
      await check("Going home asks once more, and the key H works while the player looks around (DAY-8)", async () => {
        await passMinutes(page, 65);
        await reload(page);
        await button(page, /^Go home/).waitFor();
        await page.keyboard.press("h");
        await storyPanel(page, "Go home").waitFor();
        await page.keyboard.press("Enter"); // "Keep working" has the focus.
        assert.equal(await stage(page), "late");
        await page.keyboard.press("h");
        await storyPanel(page, "Go home").waitFor();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Enter");
        assert.equal(await stage(page), "final-standup");
      });
      await check("The final standup recalls the real day, and a straightforward update gives full credit (STU-2)", async () => {
        const read = () => line(page, "Final standup");
        await page.keyboard.press("Space");
        await sameAfterReload(page, read);
        const myTurn = () => page.getByRole("group", { name: "Your update" }).isVisible();
        assert.match(await listen(page, "Final standup", () => page.keyboard.press("Enter"), myTurn), /asked me who Lex is\. I said they are new/);
        const recap = () => storyPanel(page, "What really happened").innerText();
        await sameAfterReload(page, recap);
        assert.match(await recap(), /You stayed until 6:05 pm\./);
        assert.doesNotMatch(await recap(), /Still open|Not started/);
        await page.keyboard.press("1");
        assert.equal((await state(page)).story.update, "straightforward");
        await page.keyboard.press("Space");
        await sameAfterReload(page, read);
        await listen(page, "Final standup", () => page.keyboard.press("Enter"), async () => await stage(page) === "score");
      });
      await check("The score adds up, stays after a reload, and a new day starts from it (STU-3)", async () => {
        const { story, people } = await state(page);
        assert.deepEqual(story.score, { tickets: 60, opinion: Math.round(people.opinion / 4), update: 15 });
        const read = () => storyPanel(page, "Your score").innerText();
        await sameAfterReload(page, read);
        assert.match(await read(), new RegExp(`^${75 + story.score!.opinion}\\s+of 100`));
        page.once("dialog", (dialog) => void dialog.accept());
        const loaded = page.waitForEvent("load");
        await page.keyboard.press("Tab");
        await page.keyboard.press("Enter");
        await loaded;
        await waitForGame(page);
        assert.equal(await stage(page), "commute");
        assert.equal(await scene(page), "The bike ride");
      });
    }),

    visitor("mouse", async (page) => {
      await check("The whole day works with the mouse, custom pronouns and a long name (DAY-4)", async () => {
        await button(page, /Skip to your desk/).click({ timeout: 60_000 });
        await page.getByLabel("Full name").fill(LONG_NAME);
        await page.getByLabel("Preferred name").fill(LONG_NAME);
        await page.getByLabel("Custom").click();
        await page.getByLabel("… is here").fill("ze");
        await button(page, "Save signature").click();
        await page.getByText("Fill in all three words, or leave all three blank.").waitFor();
        await page.getByLabel("ask …").fill("zir");
        await page.getByLabel("… desk").fill("zir");
        await reload(page);
        await page.getByText(`${LONG_NAME} (ze/zir)`).waitFor();
        await button(page, "Building pass").click();
        await button(page, "Denim").click();
        await page.getByLabel("Hair", { exact: true }).selectOption("1");
        await reload(page);
        await button(page, "Apply to signature").click();
        assert.equal((await state(page)).desk.look.shirt, 2);
        assert.equal((await state(page)).desk.look.style, 1);
        await page.getByText(`${LONG_NAME} (ze/zir)`).waitFor();
        await button(page, "Save signature").click();

        await fits(page, "First standup");
        const next = () => button(page, /^(Next|Say something|Start working|Think about yesterday|See your score)/).click();
        const heard = await listen(page, "First standup", next, () => page.getByRole("group", { name: "Your introduction" }).isVisible());
        assert.match(heard, /You all know zir from training\. Ze has the customer lookup app/);
        await fits(page, "First standup");
        await button(page, /Give me the hard ones/).click();
        await listen(page, "First standup", next, async () => await stage(page) === "work");
        assert.equal((await state(page)).people.opinion, 55);
      });
      await check("Leaving at 5 pm with an open ticket is no game over: a roundabout update falls apart when the opinion is low", async () => {
        const next = () => button(page, /^(Next|Say something|Start working|Think about yesterday|See your score)/).click();
        await send(page, { type: "opinion/changed", by: -30, reason: "check" });
        await passMinutes(page, 500);
        await fits(page, "5 pm");
        await button(page, /^Go home/).click();
        assert.equal(await stage(page), "final-standup");
        await listen(page, "Final standup", next, () => page.getByRole("group", { name: "Your update" }).isVisible());
        await fits(page, "Final standup");
        assert.match(await storyPanel(page, "What really happened").innerText(), /Still open/);
        await button(page, /^2 Roundabout/).click();
        const heard = await listen(page, "Final standup", next, async () => await stage(page) === "score");
        assert.match(heard, /So which tickets are closed\?/);
        const { story, people } = await state(page);
        assert.deepEqual(story.score, { tickets: 0, opinion: Math.round(people.opinion / 4), update: 0 });
        await fits(page, "Your score");
      });
    }),

    visitor("slow compiler", async (page) => {
      const answer = (how: "finish" | "fail") => page.evaluate((name) => (window as unknown as Record<string, () => void>)[name]!(), how);
      await check("While the compiler loads, the commute cannot be skipped, and the elevator waits and says why (DAY-1)", async () => {
        await page.getByText("Loading the C# compiler…").waitFor();
        await page.keyboard.press("Space");
        assert.equal(await stage(page), "commute");
        await commuteAt(page, 31.2);
        await page.getByText("The game is still loading its C# compiler").waitFor();
        assert.equal(await button(page, /Skip/).count(), 0);
        await reload(page);
        await page.getByText("The game is still loading its C# compiler").waitFor();
      });
      await check("A download that fails says so, and can be tried again", async () => {
        await answer("fail");
        await page.getByRole("heading", { name: "The C# compiler did not load" }).waitFor();
        await button(page, "Try again").click();
        await page.getByText("The game is still loading its C# compiler").waitFor();
      });
      await check("The elevator goes on by itself as soon as the compiler is ready", async () => {
        await answer("finish");
        await page.waitForFunction(() => window.game!.getState().story.stage === "signature", undefined, { timeout: 60_000 });
      });
    }, async (page) => void await page.addInitScript(() => {
      // The commute covers the office, so this visitor's browser does not draw the office in 3D. Without a graphics
      // card that takes seconds per picture while the checks of all folders run, and the elevator would hardly move.
      const original = HTMLCanvasElement.prototype.getContext as (...all: unknown[]) => unknown;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return kind.startsWith("webgl") ? null : original.call(this, kind, ...rest);
      } as typeof HTMLCanvasElement.prototype.getContext;

      // Puts a compiler in the place of the real one that is ready, or fails, when the check says so.
      const controls = window as unknown as Record<"finish" | "fail", () => void>;
      let game: typeof window.game;
      Object.defineProperty(window, "game", {
        get: () => game,
        set(next: NonNullable<typeof window.game>) {
          const { services } = next;
          const start = () => new Promise<void>((resolve, reject) => {
            controls.finish = resolve;
            controls.fail = () => reject(new Error("The check stopped the download."));
          });
          Object.defineProperty(next, "services", { value: { ...services, csharp: { start } } });
          game = next;
        },
      });
    })),
  ]);
};
export default run;
