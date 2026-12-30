// Plays the office in a real browser with real keys (OFF-1 to OFF-6, PPL-2).
//   npm run check -- folders office
//
// The checks' browser draws without a graphics card, so pictures come slowly. Every step waits for the game's state
// and never for a fixed time.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { RunFolderCheck } from "../../checks/folder-browser.ts";
import { holdClock, send, startWork, state, waitForCrash, waitForGame, waitForStart } from "../../checks/window-game.ts";
import type { GameEvent } from "../shared/events.ts";
import { PERSON_IDS } from "../shared/people.ts";
import { COWORKER_SPOTS, direction, distance, KITCHEN, LOOP, type Point, type Pose, STAND_UP, START, turnBetween, VISITOR } from "./layout.ts";
import { findPath } from "./paths.ts";

/** Small pictures are quick to draw. */
const SMALL = { width: 960, height: 600 };
const SCREENS = [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }];

type Steered = HTMLCanvasElement & { officePose?: () => Pose; officeMoves?: () => boolean };
const pose = (page: Page): Promise<Pose> => page.evaluate(() => (document.querySelector("[data-scene] canvas") as Steered).officePose!());
const sceneReady = (page: Page) => page.waitForSelector('[data-scene="ready"]', { timeout: 60_000 });
const prompt = (page: Page, label: string) => page.getByRole("button", { name: label });

async function until(what: string, test: () => Promise<boolean>, timeout = 20_000): Promise<void> {
  const end = Date.now() + timeout;
  while (!(await test())) {
    assert.ok(Date.now() < end, `Waited too long: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
}

const caught = (page: Page) => page.evaluate(() => document.pointerLockElement !== null);
const place = (page: Page) => page.evaluate(() => window.game!.getState().player.place);

/** Keeps a list of what the office reports, because some events leave no trace in the state. */
async function recordEvents(page: Page): Promise<() => Promise<GameEvent[]>> {
  await page.evaluate(() => {
    const events: unknown[] = [];
    Object.assign(window, { officeEvents: events });
    window.game!.listen((event) => events.push(event));
  });
  return () => page.evaluate(() => (window as unknown as { officeEvents: GameEvent[] }).officeEvents);
}
const breaks = async (events: () => Promise<GameEvent[]>) => (await events()).flatMap((event) => (event.type === "break/finished" ? [event.kind] : []));

/** Walks like a player: turns with the arrow keys and holds W, along a way without walls. */
async function walk(page: Page, target: Point, near = 0.35): Promise<void> {
  const held = new Set<string>();
  const hold = async (key: string, wanted: boolean) => {
    if (wanted !== held.has(key)) {
      await (wanted ? page.keyboard.down(key) : page.keyboard.up(key));
      wanted ? held.add(key) : held.delete(key);
    }
  };
  try {
    const way = [...findPath(await pose(page), target).slice(1), target];
    for (const point of way) {
      await until(`the way to ${JSON.stringify(target)}`, async () => {
        const now = await pose(page);
        const off = turnBetween(now.yaw, direction(now, point));
        const there = distance(now, point) < (point === target ? near : 0.3); // Cutting corners would lead into walls.
        await hold("ArrowLeft", !there && off > 0.14);
        await hold("ArrowRight", !there && off < -0.14);
        await hold("KeyW", !there && Math.abs(off) < 0.5);
        return there;
      }, 40_000);
    }
  } finally {
    for (const key of [...held]) {
      await hold(key, false);
    }
  }
}

/** Waits until the player has stopped, which can take a moment after the last key. */
async function standStill(page: Page): Promise<Pose> {
  let last = await pose(page);
  await until("the player stands still", async () => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const now = await pose(page);
    const still = now.x === last.x && now.z === last.z && now.yaw === last.yaw;
    last = now;
    return still;
  });
  return last;
}

/** Waits until the view is where it belongs, for example after the player looked up from the monitor. */
const viewArrives = (page: Page) => until("the view arrives", () => page.evaluate(() => new Promise<boolean>((resolve) => {
  // The scene notices a change with its next picture.
  requestAnimationFrame(() => requestAnimationFrame(() => resolve(!(document.querySelector("[data-scene] canvas") as Steered).officeMoves!())));
})));

/** Turns with short presses. On a busy computer a key can stay down much longer than this check wants. */
async function lookAt(page: Page, target: Point): Promise<void> {
  await until(`the view turns to ${JSON.stringify(target)}`, async () => {
    const now = await standStill(page);
    const off = turnBetween(now.yaw, direction(now, target));
    if (Math.abs(off) < 0.4) {
      return true;
    }
    const key = off > 0 ? "ArrowLeft" : "ArrowRight";
    await page.keyboard.down(key);
    await new Promise((resolve) => setTimeout(resolve, Math.abs(off) * 300));
    await page.keyboard.up(key);
    return false;
  }, 30_000);
}

const run: RunFolderCheck = async ({ page, check, site }) => {
  await page.setViewportSize(SMALL);
  await sceneReady(page);
  const events = await recordEvents(page);

  await check("The monitor's page is flat, sharp and clickable at three window sizes (OFF-1)", async () => {
    for (const size of SCREENS) {
      await page.setViewportSize(size);
      const monitor = page.getByTestId("monitor");
      await until("the monitor fits the window", async () => (await monitor.boundingBox())!.width > size.width * 0.7);
      const box = (await monitor.boundingBox())!;
      assert.deepEqual([box.x, box.y, box.width, box.height].map(Number.isInteger), [true, true, true, true], JSON.stringify(box));
      assert.ok(box.width >= 900 && box.height >= 560, `${box.width} by ${box.height} at ${size.width}`);
      assert.ok(box.x > 0 && box.y >= 0 && box.x + box.width < size.width && box.y + box.height < size.height);
      const topmost = await page.evaluate(({ x, y, width, height }) =>
        [[0.02, 0.02], [0.5, 0.5], [0.98, 0.98]].every(([right, down]) =>
          document.elementFromPoint(x + width * right!, y + height * down!)?.closest('[data-testid="monitor"]')), box);
      assert.ok(topmost, "Something covers the monitor's page.");
      const flat = await monitor.evaluate((element) => {
        for (let at: Element | null = element; at; at = at.parentElement) {
          if (getComputedStyle(at).transform !== "none") {
            return false;
          }
        }
        return true;
      });
      assert.ok(flat, "The monitor's page is turned or scaled.");
    }
    await page.setViewportSize(SMALL);
  });

  await check("Typing on the monitor never moves the player (OFF-2)", async () => {
    const before = await pose(page);
    await page.getByTestId("monitor").evaluate((element) => {
      const field = document.createElement("input");
      field.id = "typed";
      element.append(field);
      field.focus();
    });
    await page.keyboard.type("wasd e n www");
    await page.keyboard.press("ArrowUp");
    assert.equal(await page.locator("#typed").inputValue(), "wasd e n www");
    assert.deepEqual(await pose(page), before);
    assert.equal((await state(page)).player.view, "monitor");
    await page.locator("#typed").evaluate((element) => element.remove());
  });

  await check("F9 looks up from the monitor, and E looks back at it (OFF-2)", async () => {
    await page.keyboard.press("F9");
    await until("the player looks around", async () => (await state(page)).player.view === "room");
    await prompt(page, "Look at the monitor").waitFor();
    await page.keyboard.press("KeyE");
    await until("the player looks at the monitor", async () => (await state(page)).player.view === "monitor");
    await page.getByRole("button", { name: "Look around" }).click();
    await until("the player looks around", async () => (await state(page)).player.view === "room");
    await until("the button catches the mouse", () => caught(page));
    await page.keyboard.press("Escape");
    await until("Escape gives the mouse back", async () => !(await caught(page)));
  });

  await check("N opens the notebook, and walking keys do nothing meanwhile", async () => {
    await prompt(page, "Open the notebook").waitFor();
    await page.keyboard.press("KeyN");
    await until("the notebook is open", async () => (await state(page)).player.holding === "notebook");
    await page.keyboard.press("KeyW");
    assert.equal(await place(page), "desk");
    await send(page, { type: "player/put-down" });
  });

  await check("T, or a click on the duck, starts a talk with it, and Escape goes back to where the player looked (OFF-8)", async () => {
    const talk = page.getByRole("region", { name: "Talking to the rubber duck" });
    await prompt(page, "Talk to the duck").waitFor();
    await page.keyboard.press("KeyT");
    await talk.getByRole("textbox").waitFor();
    await page.keyboard.type("we asked");
    assert.equal(await talk.getByRole("textbox").inputValue(), "we asked", "The letters went somewhere else, or the T is in them.");
    assert.equal(await place(page), "desk");
    await page.keyboard.press("Escape");
    await talk.waitFor({ state: "detached" });
    assert.equal((await state(page)).player.view, "room");

    await send(page, { type: "player/looked-at", view: "monitor" });
    await page.setViewportSize(SCREENS[2]!);
    const monitor = page.getByTestId("monitor");
    await monitor.waitFor();
    await until("the monitor fits the window", async () => (await monitor.boundingBox())!.width > SCREENS[2]!.width * 0.7);
    // The strip on the right of the monitor, near the bottom of the window. The cursor shows where the duck is.
    const { x, width } = (await monitor.boundingBox())!;
    const middle = (x + width + SCREENS[2]!.width) / 2;
    const findDuck = async () => {
      for (let y = 780; y < 1060; y += 20) {
        await page.mouse.move(middle, y);
        if (await page.evaluate(() => document.querySelector<HTMLElement>("[data-scene] canvas")!.style.cursor) === "pointer") {
          return y;
        }
      }
      return null;
    };
    await viewArrives(page); // Before that, the duck is somewhere else a moment later.
    let last: number | null = null;
    await until("the mouse finds the duck", async () => {
      const before = last;
      last = await findDuck();
      return last !== null && last === before;
    });
    await page.mouse.click(middle, last!);
    await talk.waitFor();
    assert.equal(await monitor.count(), 0);
    await talk.getByRole("button", { name: "Leave the duck" }).click();
    await monitor.waitFor();
    assert.equal((await state(page)).player.view, "monitor");
    await page.setViewportSize(SMALL);
    await send(page, { type: "player/looked-at", view: "room" });
  });

  await check("H puts the headphones on and off, and so does a click on them (OFF-9)", async () => {
    const worn = async () => (await state(page)).player.headphones === true;
    await prompt(page, "Put on your headphones").waitFor();
    await page.keyboard.press("KeyH");
    await until("the headphones are on", worn);
    await prompt(page, "Take off your headphones").waitFor();
    await page.keyboard.press("KeyH");
    await until("the headphones are off", async () => !(await worn()));

    // They hang on the left, behind the notebook. The cursor shows where, as soon as the mouse is free.
    await viewArrives(page);
    await page.keyboard.press("Escape");
    await until("Escape gives the mouse back", async () => !(await caught(page)));
    let found = { x: 0, y: 0 };
    await until("the mouse finds the headphones", async () => {
      for (let x = 60; x < SMALL.width / 3; x += 20) {
        for (let y = SMALL.height * 0.6; y < SMALL.height * 0.95; y += 20) {
          await page.mouse.move(x, y);
          if (await page.evaluate(() => document.querySelector<HTMLElement>("[data-scene] canvas")!.style.cursor) === "pointer") {
            found = { x: x + 15, y };
            return true;
          }
        }
      }
      return false;
    });
    await page.mouse.click(found.x, found.y);
    await until("the headphones are on", worn);
    await page.mouse.click(found.x, found.y);
    await until("the headphones are on their stand", async () => !(await worn()));
    await page.keyboard.press("KeyH");
    await until("the headphones are on", worn);
  });

  await check("P takes out the phone at the desk and on the way, and the headphones stay on (OFF-9)", async () => {
    const holds = async () => (await state(page)).player.holding;
    await prompt(page, "Take out your phone").waitFor();
    await page.keyboard.press("KeyP");
    await until("the phone is out", async () => (await holds()) === "phone");
    await page.keyboard.press("KeyW");
    assert.equal(await place(page), "desk");
    await page.keyboard.press("Escape");
    await until("the phone is away", async () => (await holds()) === null);
    await prompt(page, "Get up").waitFor();
    await page.keyboard.press("KeyW");
    await until("the player gets up", async () => (await pose(page)).seat === null);
    await page.keyboard.press("KeyP");
    await until("the phone is out", async () => (await holds()) === "phone");
    await page.keyboard.press("Escape");
    await until("the phone is away", async () => (await holds()) === null);
    assert.equal((await state(page)).player.headphones, true);
  });

  await check("The player walks to the coffee machine and gets a coffee (OFF-5, OFF-6)", async () => {
    await walk(page, { x: KITCHEN.machine.x, z: 14.1 });
    await until("the story hears it", async () => (await place(page)) === "coffee-machine");
    await lookAt(page, KITCHEN.machine);
    await prompt(page, "Make a coffee").waitFor();
    await page.keyboard.press("KeyE");
    await prompt(page, "Take your coffee").waitFor({ timeout: 20_000 });
    assert.deepEqual(await breaks(events), []);
    await page.keyboard.press("KeyE");
    await until("the coffee break counts", async () => (await breaks(events)).includes("coffee"));
  });

  await check("Walls stop the player", async () => {
    // Straight into the counter
    await lookAt(page, KITCHEN.machine);
    await page.keyboard.down("KeyW");
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await page.keyboard.up("KeyW");
    const { x, z } = await pose(page);
    assert.ok(z < 15.2 && z > 13 && x > 0 && x < 24, `${x}, ${z}`);
  });

  await check("A reload returns the player to the same spot and direction", async () => {
    const before = await standStill(page);
    await page.reload();
    await waitForGame(page);
    await sceneReady(page);
    const after = await pose(page);
    assert.ok(distance(before, after) < 0.01 && Math.abs(turnBetween(before.yaw, after.yaw)) < 0.01, `${JSON.stringify(before)} became ${JSON.stringify(after)}`);
  });

  const later = await recordEvents(page);
  await check("One time around the windows is a break (OFF-6)", async () => {
    const start = LOOP.map((point, index) => ({ index, away: distance(point, { x: 3, z: 13 }) })).sort((one, other) => one.away - other.away)[0]!.index;
    for (let step = 0; step < LOOP.length; step++) {
      if ((await breaks(later)).includes("window-loop")) {
        break;
      }
      await walk(page, LOOP[(start + step) % LOOP.length]!, 0.8);
    }
    await until("the loop counts", async () => (await breaks(later)).includes("window-loop"), 5000);
  });

  await check("The player sits in the stall with the phone, and leaves again (OFF-6)", async () => {
    await walk(page, STAND_UP["bathroom-stall"]);
    await lookAt(page, { x: STAND_UP["bathroom-stall"].x, z: 16 });
    await prompt(page, "Sit down").waitFor();
    await page.keyboard.press("KeyE");
    await until("the player sits", async () => (await place(page)) === "bathroom-stall");
    await prompt(page, "Take out your phone").waitFor();
    await page.keyboard.press("KeyE");
    await until("the phone is out", async () => (await state(page)).player.holding === "phone");
    await send(page, { type: "player/put-down" });
    await prompt(page, "Leave the stall").waitFor();
    await page.keyboard.press("KeyW");
    await until("the bathroom break counts", async () => (await breaks(later)).includes("bathroom"));
  });

  await check("The player walks back and sits down at the desk", async () => {
    await walk(page, STAND_UP.desk);
    await lookAt(page, START.desk);
    await prompt(page, "Sit down at your desk").waitFor();
    await page.keyboard.press("KeyE");
    await until("the monitor is in view", async () => {
      const { player } = await state(page);
      return player.place === "desk" && player.view === "monitor";
    });
    await page.getByTestId("monitor").waitFor();
  });

  await check("A visitor turns the player away from the monitor, and nothing holds the mouse (PPL-2)", async () => {
    const { minutes } = (await state(page)).clock;
    await send(page, { type: "visit/started", person: "diane", arrivesAt: minutes + 0.3 }, { type: "visit/arrived", person: "diane" });
    await until("the player looks at Diane", async () => Math.abs(turnBetween((await pose(page)).yaw, direction(await pose(page), VISITOR))) < 0.1);
    await page.locator("[data-scene] canvas").click({ position: { x: 300, y: 200 } });
    assert.equal(await page.evaluate(() => document.pointerLockElement), null);
    await send(page, { type: "visit/ended", person: "diane" });
  });

  await check("T talks to a coworker, whose face stays above the conversation", async () => {
    await page.setViewportSize(SCREENS[0]!);
    const { minutes } = (await state(page)).clock;
    await send(page, { type: "person/went-to", person: "gwen", place: "coffee-machine", arrivesAt: minutes }, { type: "player/moved-to", place: "coffee-machine" });
    const gwen = COWORKER_SPOTS.gwen["coffee-machine"];
    await until("the player is at the coffee machine", async () => distance(await pose(page), START["coffee-machine"]) < 0.1);
    await walk(page, { x: gwen.x + 1.3, z: gwen.z + 0.2 });
    await lookAt(page, gwen);
    await prompt(page, "Talk to Gwen").waitFor();
    await page.keyboard.press("KeyT");
    const panel = (await page.getByRole("region", { name: "Talking to Gwen" }).boundingBox())!;
    assert.ok((await events()).some((event) => event.type === "player/approached" && event.person === "gwen"));
    const button = (await prompt(page, "Talk to Gwen").boundingBox())!;
    assert.ok(button.y + button.height <= panel.y, `The prompt ends at ${button.y + button.height}, and the conversation starts at ${panel.y}`);
    // She is smaller than the player, so without this turn her face would be behind the conversation.
    await until("the player looks Gwen in the face", async () => {
      const now = await pose(page);
      return now.pitch < -0.1 && Math.abs(turnBetween(now.yaw, direction(now, gwen))) < 0.1;
    });
    await page.setViewportSize(SMALL);
  });

  await check("The conversation ends when the coworker walks away, and nobody can talk to someone who is leaving", async () => {
    const { minutes } = (await state(page)).clock;
    await page.getByRole("region", { name: "Talking to Gwen" }).waitFor();
    await send(page, { type: "person/went-to", person: "gwen", place: "own-desk", arrivesAt: minutes + 1 });
    await prompt(page, "Talk to Gwen").waitFor({ state: "detached" });
    await page.getByRole("region", { name: "Talking to Gwen" }).waitFor({ state: "detached" });
    assert.ok((await events()).some((event) => event.type === "player/walked-away" && event.person === "gwen"));
  });

  await check("In both standups the player stands with all four coworkers and cannot walk (DAY-5)", async () => {
    const { page: other } = await site.visit({ viewport: SMALL });
    await other.goto(site.url);
    await waitForGame(other);
    await send(other, { type: "story/commute-finished" }, { type: "story/signature-created", name: "Alex", pronouns: { subject: "they", object: "them", possessive: "their", verbs: "plural" } });
    await sceneReady(other);
    const isStandup = async () => {
      await until("the player is in the standup area", async () => distance(await pose(other), START["standup-area"]) < 0.01);
      const { player, people } = await state(other);
      assert.equal(player.place, "standup-area");
      assert.deepEqual(PERSON_IDS.map((id) => people.whereabouts[id].place), PERSON_IDS.map(() => "standup-area"));
      const before = await pose(other);
      const toTheSide = PERSON_IDS.map((id) => Math.abs(turnBetween(before.yaw, direction(before, COWORKER_SPOTS[id]["standup-area"]))));
      assert.ok(Math.max(...toTheSide) < 0.7, `Someone stands outside the view: ${toTheSide}`); // Radians. The view ends at 0.78.
      await other.keyboard.down("KeyW");
      await new Promise((resolve) => setTimeout(resolve, 700));
      await other.keyboard.up("KeyW");
      assert.deepEqual(await pose(other), before);
    };
    await isStandup();

    // From here on the mouse aims and W A S D walk, without a click first and without the arrow keys.
    assert.equal(await caught(other), false);
    await other.keyboard.press("Space"); // Browsers only give the mouse to a page that the player has just used.
    await send(other, { type: "story/introduction-chosen", introduction: "modest" });
    await until("the mouse aims after the standup", () => caught(other));
    const start = await standStill(other);
    await other.mouse.move(300, 300);
    await other.mouse.move(420, 300);
    await until("the view follows the mouse", async () => Math.abs(turnBetween(start.yaw, (await pose(other)).yaw)) > 0.1);
    await other.keyboard.press("Escape");
    await until("Escape gives the mouse back", async () => !(await caught(other)));
    await until("a step catches the mouse again", async () => {
      await other.keyboard.press("KeyS"); // Right after Escape, the browser says no for a moment.
      await new Promise((resolve) => setTimeout(resolve, 200));
      return caught(other);
    });

    await send(other, { type: "player/moved-to", place: "desk" });
    await until("the player is back at the desk", async () => (await pose(other)).seat === "desk");
    await other.evaluate(() => (window.game as unknown as { advance(ms: number): void }).advance(480 * 10_000));
    await send(other, { type: "story/left-office" });
    assert.equal((await state(other)).story.stage, "final-standup");
    await isStandup();
    await other.context().close();
  });

  await check("On a slow computer the pictures get simpler, the clock stays right, and nothing is drawn behind the monitor", async () => {
    const { page: other } = await site.visit({ viewport: SMALL });
    await other.addInitScript(() => {
      // Looks like a graphics card, but one that needs a tenth of a second for each picture.
      const { getParameter, drawElements } = WebGL2RenderingContext.prototype;
      WebGL2RenderingContext.prototype.getParameter = function (name: number) {
        return name === 0x9246 ? "A slow card" : getParameter.call(this, name);
      };
      const counter = window as unknown as { drawn: number };
      counter.drawn = 0;
      WebGL2RenderingContext.prototype.drawElements = function (...all) {
        counter.drawn++;
        drawElements.apply(this, all);
      };
      const next = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (run) => next(() => setTimeout(() => next(run), 85));
    });
    await other.goto(site.url);
    await waitForGame(other);
    await sceneReady(other);
    const pixels = () => other.locator("[data-scene] canvas").evaluate((canvas: HTMLCanvasElement) => canvas.width / canvas.clientWidth);
    assert.equal(await pixels(), 1);
    await startWork(other);
    await send(other, { type: "player/moved-to", place: "walking" });
    await until("the pictures have fewer pixels", async () => Math.abs(await pixels() - 0.5) < 0.01, 40_000);

    const times = () => other.evaluate(() => ({ story: window.game!.getState().clock.minutes, real: performance.now() / 10_000 }));
    const before = await times();
    await other.keyboard.down("ArrowLeft");
    await new Promise((resolve) => setTimeout(resolve, 4000));
    await other.keyboard.up("ArrowLeft");
    const after = await times();
    const difference = after.story - before.story - (after.real - before.real);
    assert.ok(Math.abs(difference) < 0.06, `The story's clock is ${difference} minutes off after 4 seconds`);

    await send(other, { type: "player/moved-to", place: "desk" }, { type: "player/looked-at", view: "monitor" });
    const drawn = () => other.evaluate(() => (window as unknown as { drawn: number }).drawn);
    const isStill = async () => {
      const first = await drawn();
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return await drawn() === first;
    };
    await until("the last picture of the desk", isStill);
    const { minutes } = (await state(other)).clock;
    await send(other, { type: "person/went-to", person: "gwen", place: "coffee-machine", arrivesAt: minutes + 0.2 });
    await other.evaluate(() => (window.game as unknown as { advance(ms: number): void }).advance(20_000));
    assert.ok(await isStill(), "Something was drawn behind the monitor.");
    // The steam is the only sign of a coffee that helps, so it has to go away beside the monitor too (BRK-4).
    await send(other, { type: "break/finished", kind: "coffee" });
    await until("the picture with the coffee", isStill);
    const withSteam = await drawn();
    await other.evaluate(() => (window.game as unknown as { advance(ms: number): void }).advance(390_000));
    assert.equal(await drawn(), withSteam, "Something was drawn while the coffee still helps.");
    await other.evaluate(() => (window.game as unknown as { advance(ms: number): void }).advance(20_000));
    await until("a picture without steam", async () => await drawn() > withSteam);
    await until("the last picture without steam", isStill);
    await send(other, { type: "player/looked-at", view: "room" });
    assert.ok(!await isStill(), "Nothing was drawn after looking up.");
    await other.context().close();
  });

  await check("After a crash, the monitor and a sign above the desk show from afar when the computer is back (PC-6)", async () => {
    const { page: other } = await site.visit({ viewport: SMALL });
    other.setDefaultTimeout(20_000);
    await other.addInitScript(() => { window.todaysCrash = 9 * 60 + 8; });
    await other.goto(site.url);
    await waitForGame(other);
    await holdClock(other);
    await sceneReady(other);
    await startWork(other);
    await send(other, { type: "player/moved-to", place: "desk" });
    /** How many points of the picture are as blue as the blue screen. The sky is much brighter. */
    const blue = async () => {
      const picture = (await other.screenshot()).toString("base64");
      return other.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        const { data: points } = context.getImageData(0, 0, image.width, image.height);
        let count = 0;
        for (let at = 0; at < points.length; at += 4) {
          const [red, green, blueness] = [points[at]!, points[at + 1]!, points[at + 2]!];
          count += Number(blueness > 110 && blueness > red * 3 && blueness > green * 1.8);
        }
        return count;
      }, picture);
    };
    const sign = other.getByText(/^Your desk/);
    await waitForCrash(other, "blue");
    await send(other, { type: "player/looked-at", view: "room" });
    await until("the monitor in the room is blue", async () => await blue() > 10_000);
    assert.equal(await sign.isVisible(), false, "The sign covers the desk that it points to.");
    await send(other, { type: "player/moved-to", place: "window-loop" });
    await until("the sign says so", async () => await sign.isVisible() && await sign.innerText() === "Your desk: blue screen");
    await waitForCrash(other, "restarting");
    await until("the sign counts", async () => /^Your desk: starting again, \d+%$/.test(await sign.innerText()));
    await send(other, { type: "player/moved-to", place: "bathroom-stall" });
    await until("the sign shows in the stall", () => sign.isVisible());
    await waitForCrash(other, "ready");
    await until("the sign says that it is ready", async () => await sign.innerText() === "Your desk: the computer is ready");
    await send(other, { type: "player/moved-to", place: "desk" }, { type: "player/looked-at", view: "room" });
    await until("the monitor is not blue anymore", async () => await blue() < 1000);
    await send(other, { type: "player/moved-to", place: "coffee-machine" });
    await until("the sign only shows the way", async () => await sign.isVisible() && await sign.innerText() === "Your desk");
    await other.context().close();
  });

  await check("The monitor and its light show from the chair whether the computer sleeps, is off or starts (PC-9)", async () => {
    const { page: other } = await site.visit({ viewport: SMALL });
    other.setDefaultTimeout(20_000);
    await other.goto(site.url);
    await waitForGame(other);
    await holdClock(other);
    await sceneReady(other);
    await startWork(other);
    await send(other, { type: "player/moved-to", place: "desk" });
    /** How many points are as dark as a screen that is off, and as green as the light on the monitor's frame. */
    const look = async () => {
      const picture = (await other.screenshot()).toString("base64");
      return other.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        context.drawImage(image, 0, 0);
        const { data: points } = context.getImageData(0, 0, image.width, image.height);
        const count = { dark: 0, green: 0 };
        for (let at = 0; at < points.length; at += 4) {
          const [red, green, blue] = [points[at]!, points[at + 1]!, points[at + 2]!];
          count.dark += Number(red + green + blue < 75);
          count.green += Number(green > 150 && green > red * 1.3 && green > blue * 1.3);
        }
        return count;
      }, picture);
    };
    await send(other, { type: "player/looked-at", view: "room" });
    let on = await look();
    await until("the camera stands still", async () => {
      const before = on;
      await other.waitForTimeout(300);
      on = await look();
      return on.dark === before.dark;
    });
    const isDark = async () => (await look()).dark > on.dark * 1.5;
    /** What the player does at the monitor, and then looks at from the chair. */
    const press = (type: "power/asleep" | "power/awake" | "power/off" | "power/starting") =>
      send(other, { type: "player/looked-at", view: "monitor" }, { type }, { type: "player/looked-at", view: "room" });
    await press("power/asleep");
    await until("the sleeping monitor is dark", isDark);
    await press("power/awake");
    await until("the monitor shows the desktop again", async () => !await isDark());
    await press("power/off");
    await until("the monitor is off", isDark);
    await send(other, { type: "player/looked-at", view: "monitor" });
    await until("the light is off", async () => (await look()).green === 0);
    await send(other, { type: "power/starting" });
    await until("the light is on", async () => (await look()).green > 5);
    await send(other, { type: "player/moved-to", place: "window-loop" });
    const sign = other.getByText(/^Your desk/);
    await until("the sign counts", async () => await sign.isVisible() && /^Your desk: starting again, \d+%$/.test(await sign.innerText()));
    await waitForStart(other);
    await until("the sign says that it is ready", async () => await sign.innerText() === "Your desk: the computer is ready");
    await other.context().close();
  });

  await check("Without WebGL, buttons lead to the desk and to every break", async () => {
    const { page: other } = await site.visit({ viewport: SMALL });
    other.setDefaultTimeout(10_000);
    await other.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return kind.startsWith("webgl") ? null : (original as (...all: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof original;
    });
    await other.goto(site.url);
    await waitForGame(other);
    await startWork(other);
    const heard = await recordEvents(other);
    const click = (name: string) => other.getByRole("button", { name, exact: true }).click();
    await click("The coffee machine");
    await click("Make a coffee");
    await other.getByRole("button", { name: "Take your coffee" }).click({ timeout: 20_000 });
    await click("The windows");
    await click("Walk all the way around");
    await click("The restroom");
    await click("Take out your phone");
    await send(other, { type: "player/put-down" });
    await click("Leave the stall");
    assert.deepEqual(await breaks(heard), ["coffee", "window-loop", "bathroom"]);
    await click("Back to your desk");
    await other.getByTestId("monitor").waitFor();
    await other.getByRole("button", { name: "Look around" }).click();
    await other.getByText("Your coffee is steaming.").waitFor();
    await click("Put on your headphones");
    await click("Take off your headphones");
    await click("Take out your phone");
    await other.getByRole("button", { name: "Put the phone away" }).click();
    await click("Look at the monitor");
    await other.getByTestId("monitor").waitFor();
    await click("My desk");
    await click("Open desk box");
    await click("Unpack");
    await click("Inspect Lamp");
    await click("Switch on");
    await click("Nameplate");
    await click("Color");
    await other.getByText(/out of cyan/).waitFor();
    await click("Print in black and white");
    await click("Check the printer");
    await click("Collect name strip");
    await click("Next step");
    const note = other.getByLabel("One thought for when you come back");
    await note.fill("Try an empty list.");
    await click("Pin next step");
    await note.fill("Draft for later");
    await other.reload();
    await waitForGame(other);
    await other.locator("blockquote").filter({ hasText: "Try an empty list." }).waitFor();
    assert.equal(await note.inputValue(), "Draft for later");
    const { desk } = await state(other);
    assert.equal(desk.strip, "mounted");
    assert.ok(desk.decor.lamp && desk.decor.plant);
    await other.keyboard.press("Escape");
    await other.getByRole("dialog", { name: "Office details" }).waitFor({ state: "hidden" });
    assert.equal((await state(other)).desk.practice, false);
    other.once("dialog", dialog => dialog.accept());
    await Promise.all([other.waitForEvent("load"), click("Start a new day")]);
    await waitForGame(other);
    await startWork(other);
    await click("Back to your desk");
    await click("Training notes");
    await click("Sam’s printer test");
    await click("Send new job #17");
    await click("Send new job #18");
    await click("Show Sam and keep this test");
    await other.getByText(/Revised tray/).waitFor();
    await click("Clear queue");
    await click("Replay saved test");
    assert.equal((await state(other)).desk.jobs.length, 2);
    assert.deepEqual((await state(other)).desk.pins, {});
    await other.context().close();
  });
};

export default run;
