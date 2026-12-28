// The office without a browser: the floor plan, the walls, the places and breaks, and the light.

import rapier from "@dimforge/rapier3d-compat";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { parts } from "../app/parts.ts";
import { createGame } from "../core/game.ts";
import type { GameEvent } from "../shared/events.ts";
import { PERSON_IDS } from "../shared/people.ts";
import { THEY } from "../shared/people.ts";
import { lightAt } from "./daylight.ts";
import { BLOCKS, COWORKER_SPOTS, distance, FLOOR, inside, LOOP, placeAt, placeOf, type Point, PLAYER_RADIUS, STAND_UP, START, VISITOR, WAY_OUT } from "./layout.ts";
import { monitorBox } from "./monitor-box.ts";
import { alongPath, blockedCells, findPath, pathLength, reachableCells } from "./paths.ts";
import { atMonitor, coffeeStep, hasAttention, type Own, sitDown, standUp, takeOut, useCoffeeMachine, walkedTo } from "./player.ts";
import { createWalker, type Walker } from "./walker.ts";

const spots = Object.values(COWORKER_SPOTS).flatMap((places) => Object.values(places));

describe("the floor plan", () => {
  it("lets the player reach every place, every point of the loop and every coworker from the desk", () => {
    const blocked = blockedCells(BLOCKS, PLAYER_RADIUS);
    const reached = [...reachableCells(STAND_UP.desk, blocked)].map((cell) => ({ x: ((cell % 120) + 0.5) * 0.2, z: (Math.floor(cell / 120) + 0.5) * 0.2 }));
    const near = (point: Point) => Math.min(...reached.map((cell) => distance(cell, point)));
    for (const point of [START.walking, START["standup-area"], START["coffee-machine"], START["window-loop"], STAND_UP["bathroom-stall"], VISITOR, WAY_OUT, ...LOOP]) {
      expect(near(point), JSON.stringify(point)).toBeLessThan(0.3);
    }
    for (const spot of spots) {
      expect(near(spot), JSON.stringify(spot)).toBeLessThan(1);
    }
  });

  it("puts each starting pose in the place it belongs to", () => {
    for (const [place, pose] of Object.entries(START)) {
      expect(placeOf(pose)).toBe(place);
    }
  });

  it("finds a way between any two coworkers' spots without going through a wall", () => {
    const blocked = blockedCells(BLOCKS, 0.1);
    for (const from of spots) {
      for (const to of [VISITOR, WAY_OUT, ...spots]) {
        const path = findPath(from, to);
        const length = pathLength(path);
        // The first and last bit may leave a chair, which counts as an obstacle.
        for (let walked = 1; walked < length - 1; walked += 0.1) {
          const { at } = alongPath(path, walked);
          expect(blocked[Math.floor(at.z / 0.2) * 120 + Math.floor(at.x / 0.2)]).toBe(0);
        }
      }
    }
  });
});

describe("walking", () => {
  let walker: Walker;
  beforeAll(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await rapier.init();
    walker = createWalker(rapier, new rapier.World({ x: 0, y: 0, z: 0 }));
  });

  it("stops at walls and slides along them", () => {
    expect(walker.move({ x: 12, z: 1 }, 0, -5).z).toBeGreaterThan(PLAYER_RADIUS - 0.01);
    const slid = walker.move({ x: 12, z: 0.3 }, 1, -1);
    expect(slid.x).toBeGreaterThan(12.6);
  });

  it("never lets the player leave the floor, enter a wall or get stuck, whatever they press", () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const visited = new Set<string>();
    let at: Point = STAND_UP.desk;
    let heading = 0;
    for (let step = 0; step < 60_000; step++) {
      if (step % 25 === 0) {
        heading = random() * 2 * Math.PI;
      }
      const speed = random() < 0.05 ? 1.5 : 0.09; // Now and then a very slow computer.
      at = walker.move(at, Math.sin(heading) * speed, Math.cos(heading) * speed);
      visited.add(`${Math.floor(at.x / 2)},${Math.floor(at.z / 2)}`);
    }
    for (const block of BLOCKS) {
      expect(inside(block, at)).toBe(false);
    }
    expect(inside({ x0: 0, x1: FLOOR.width, z0: 0, z1: FLOOR.depth }, at)).toBe(true);
    expect(visited.size).toBeGreaterThan(60); // It got around the whole floor instead of ending in a corner.
  }, 30_000);
});

describe("places and breaks", () => {
  function startWork() {
    const game = createGame({ parts });
    game.send({ type: "story/commute-finished" });
    game.send({ type: "story/signature-created", name: "Alex", pronouns: THEY });
    game.send({ type: "story/introduction-chosen", introduction: "modest" });
    const heard: GameEvent[] = [];
    game.listen((event) => heard.push(event));
    const own = game.ownData("office") as Own;
    const stand = (point: Point) => walkedTo(game, own, { ...point, yaw: 0, pitch: 0, seat: null });
    return { game, own, stand, breaks: () => heard.flatMap((event) => (event.type === "break/finished" ? [event.kind] : [])) };
  }

  it("follows the story from the desk to the standup area", () => {
    const game = createGame({ parts });
    const own = game.ownData("office") as Own;
    expect(own.getState().pose).toBeNull();
    game.send({ type: "story/commute-finished" });
    expect(own.getState().pose).toEqual(START.desk);
    game.send({ type: "story/signature-created", name: "Alex", pronouns: THEY });
    expect(own.getState().pose).toEqual(START["standup-area"]);
    expect(hasAttention(game.getState())).toBe(false);
  });

  it("follows another folder that moves the player", () => {
    const { game, own } = startWork();
    game.send({ type: "player/moved-to", place: "window-loop" });
    expect(own.getState().pose).toEqual(START["window-loop"]);
  });

  it("tells the story where the player walks", () => {
    const { game, stand } = startWork();
    for (const [point, place] of [[LOOP[1], "window-loop"], [START["coffee-machine"], "coffee-machine"], [START.walking, "walking"], [START["standup-area"], "standup-area"]] as const) {
      stand(point!);
      expect(game.getState().player.place).toBe(place);
    }
  });

  it("finishes the window loop after every point, in either direction, and starts again at zero", () => {
    const { own, stand, breaks } = startWork();
    for (const point of [...LOOP].reverse().slice(1)) {
      stand(point);
    }
    expect(breaks()).toEqual([]);
    stand(LOOP.at(-1)!);
    expect(breaks()).toEqual(["window-loop"]);
    expect(own.getState().loop.length).toBeLessThan(2);
  });

  it("does not count a loop that the player interrupts by sitting down", () => {
    const { game, own, stand, breaks } = startWork();
    LOOP.slice(1).forEach(stand);
    sitDown(game, own, "desk");
    stand(LOOP[0]!);
    expect(breaks()).toEqual([]);
  });

  it("makes coffee in story time, and only while the clock runs", () => {
    const { game, own, stand, breaks } = startWork();
    stand(START["coffee-machine"]);
    useCoffeeMachine(game, own);
    useCoffeeMachine(game, own);
    expect(breaks()).toEqual([]);
    game.advance(6000);
    useCoffeeMachine(game, own);
    expect(breaks()).toEqual(["coffee"]);
    expect(own.getState().cup).toBe("hand");
    sitDown(game, own, "desk");
    expect(own.getState().cup).toBe("desk");
  });

  it("does not let a coffee slow the coffee machine down", () => {
    const { game, own, stand, breaks } = startWork();
    stand(START["coffee-machine"]);
    for (let cup = 0; cup < 2; cup++) {
      useCoffeeMachine(game, own);
      game.advance(4500);
      expect(coffeeStep(own.getState(), game.getState().clock.minutes)).toBe("wait");
      game.advance(500);
      useCoffeeMachine(game, own);
    }
    expect(breaks()).toEqual(["coffee", "coffee"]);
  });

  it("ends the bathroom break when the player leaves the stall", () => {
    const { game, own, stand, breaks } = startWork();
    stand(STAND_UP["bathroom-stall"]);
    sitDown(game, own, "bathroom-stall");
    expect(game.send({ type: "player/picked-up", item: "phone" })).toBe(true);
    expect(hasAttention(game.getState())).toBe(false);
    game.send({ type: "player/put-down" });
    expect(breaks()).toEqual([]);
    standUp(game, own);
    expect(breaks()).toEqual(["bathroom"]);
    expect(game.getState().player.place).toBe("walking");
  });

  it("turns from the monitor to the duck and back (OFF-8)", () => {
    const { game, own } = startWork();
    expect(takeOut(game, "duck"), "the duck stays on the desk").toBe(false);
    sitDown(game, own, "desk");
    for (const view of ["monitor", "room"] as const) {
      game.send({ type: "player/looked-at", view });
      expect(takeOut(game, "duck")).toBe(true);
      expect(atMonitor(game.getState())).toBe(false);
      expect(hasAttention(game.getState())).toBe(false);
      game.send({ type: "player/put-down" });
      expect(atMonitor(game.getState())).toBe(view === "monitor");
    }
  });

  it("does not listen to the keyboard while the player uses the computer", () => {
    const { game, own } = startWork();
    expect(hasAttention(game.getState())).toBe(true);
    sitDown(game, own, "desk");
    expect(hasAttention(game.getState())).toBe(false);
    game.send({ type: "player/looked-at", view: "room" });
    expect(hasAttention(game.getState())).toBe(true);
    game.send({ type: "clock/paused" });
    expect(hasAttention(game.getState())).toBe(false);
  });
});

it("gives the monitor's contents enough room in every window size", () => {
  // The page's top bar takes about 50 pixels, and the browser's own bars are not part of these sizes.
  for (const [width, height] of [[1366, 768 - 50], [1440, 900 - 50], [1920, 1080 - 50]] as const) {
    const box = monitorBox(width, height);
    expect(box.width).toBeGreaterThanOrEqual(900);
    expect(box.height).toBeGreaterThanOrEqual(560);
    expect((box.width * box.height) / (width * height)).toBeGreaterThan(0.6);
    expect(height - box.top - box.height).toBeGreaterThan(80);
    expect(Object.values(box).every(Number.isInteger)).toBe(true);
  }
  // Small laptops, with the browser's own bars taken off. The desk may disappear there, but not the task bar.
  for (const [width, height] of [[1366, 611], [1280, 551], [1100, 530]] as const) {
    const box = monitorBox(width, height);
    expect(box.height).toBeGreaterThanOrEqual(Math.min(560, height - 48));
    expect(box.top + box.height).toBeLessThan(height - 30);
    expect(Object.values(box).every(Number.isInteger)).toBe(true);
  }
});

it("brings the sun from the left to the right, and night before 5 pm (DAY-9)", () => {
  const [morning, noon, afternoon, five, late] = [540, 720, 930, 1015, 1020].map((minutes, index) => lightAt(minutes, index === 4)) as [ReturnType<typeof lightAt>, ReturnType<typeof lightAt>, ReturnType<typeof lightAt>, ReturnType<typeof lightAt>, ReturnType<typeof lightAt>];
  expect(morning.sun[0]).toBeLessThan(-0.3);
  expect(afternoon.sun[0]).toBeGreaterThan(0.3);
  expect(noon.sun[1]).toBeGreaterThan(afternoon.sun[1] * 1.7);
  expect(five.sunStrength).toBe(0);
  expect(five.town).toBeGreaterThan(0.9);
  expect(Math.max(...five.skyTop)).toBeLessThan(0.3);
  expect(late.lamps).toBeLessThan(five.lamps);
});

it("keeps coworkers out of each other's way in every place", () => {
  for (const place of ["own-desk", "standup-area", "coffee-machine"] as const) {
    PERSON_IDS.forEach((one, index) => PERSON_IDS.slice(index + 1).forEach((other) => {
      expect(distance(COWORKER_SPOTS[one][place], COWORKER_SPOTS[other][place])).toBeGreaterThan(0.7);
    }));
  }
  expect(placeAt(VISITOR)).toBe("walking");
});
