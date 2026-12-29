import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GameEvent } from "../shared/events.ts";
import type { Parts } from "../shared/parts.ts";
import { isComputerDown } from "../shared/state.ts";
import { CRASH_CHANCE, FIRST_CRASH, LAST_CRASH, REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import { createGame, type RunningGame } from "./game.ts";
import { chooseCrash } from "./todays-crash.ts";

const part = (id: string) => ({ id, stateVersion: 1, newState: () => null, createServices: () => ({}) });
const parts = Object.fromEntries(
  ["story", "computer", "developer-tools", "react-preview", "office", "people-and-time", "invented-web", "phone-game", "music"]
    .map((id) => [id.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase()), part(id)]),
) as unknown as Parts;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {}); // The game says so when an event is not possible.
  return () => vi.restoreAllMocks();
});

/** Gives these numbers, one after the other. */
const says = (...numbers: number[]) => () => numbers.shift()!;

describe("the day's crash (PC-6)", () => {
  it("comes on one day in ten", () => {
    expect(CRASH_CHANCE).toBe(0.1);
    expect(chooseCrash(says(0.1))).toBeUndefined();
    expect(chooseCrash(says(0.0999, 0))).toBe(FIRST_CRASH);
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const days = Array.from({ length: 20_000 }, () => chooseCrash(random));
    expect(days.filter((at) => at !== undefined).length / days.length).toBeCloseTo(0.1, 2);
  });

  it("is neither in the first hour of work nor in the last half hour", () => {
    for (const chance of [0, 0.5, 0.999999]) {
      const at = chooseCrash(says(0, chance))!;
      expect(at).toBeGreaterThanOrEqual(10 * 60 + 30);
      expect(at).toBeLessThan(LAST_CRASH);
      expect(Number.isInteger(at)).toBe(true);
    }
  });
});

describe("a crash", () => {
  const minutes = (game: RunningGame, count: number) => {
    for (let minute = 0; minute < count; minute++) {
      game.advance(REAL_MS_PER_STORY_MINUTE);
    }
  };
  /** A day at work, with the player in front of the monitor. */
  function work(crashAt?: number): RunningGame {
    const game = createGame({ parts, crashAt });
    game.send({ type: "story/commute-finished" });
    game.send({ type: "story/signature-created", name: "Alex", pronouns: game.getState().player.pronouns });
    game.send({ type: "story/introduction-chosen", introduction: "modest" });
    game.send({ type: "player/moved-to", place: "desk" });
    return game;
  }
  const phase = (game: RunningGame) => game.getState().computer.crash?.phase;

  it("never happens on a day without one", () => {
    const game = work();
    expect(game.send({ type: "computer/crashed" })).toBe(false);
    expect(game.getState().computer).not.toHaveProperty("crash");
  });

  it("closes the open window, and no window opens until the computer is back", () => {
    const game = work(600);
    game.send({ type: "computer/tool-opened", tool: "studio" });
    expect(game.send({ type: "computer/crashed" })).toBe(true);
    expect(game.getState().computer.openTool).toBeNull();
    expect(game.send({ type: "computer/tool-opened", tool: "studio" })).toBe(false);
    game.send({ type: "computer/restarting" });
    expect(isComputerDown(game.getState())).toBe(true);
    expect(game.send({ type: "computer/tool-opened", tool: "studio" })).toBe(false);
    game.send({ type: "computer/ready" });
    expect(phase(game), "seen at once, because the player sits in front of it").toBe("over");
    expect(game.send({ type: "computer/tool-opened", tool: "studio" })).toBe(true);
    expect(game.send({ type: "computer/crashed" }), "once a day").toBe(false);
  });

  it("happens only in front of the player's eyes, and not during a visit", () => {
    const game = work(600);
    const blocked: [GameEvent, GameEvent][] = [
      [{ type: "player/looked-at", view: "room" }, { type: "player/looked-at", view: "monitor" }],
      [{ type: "player/picked-up", item: "duck" }, { type: "player/put-down" }],
      [{ type: "player/moved-to", place: "window-loop" }, { type: "player/moved-to", place: "desk" }],
      [{ type: "visit/started", person: "diane", arrivesAt: 600 }, { type: "visit/ended", person: "diane" }],
    ];
    for (const [before, after] of blocked) {
      game.send(before);
      expect(game.send({ type: "computer/crashed" }), before.type).toBe(false);
      expect(phase(game)).toBe("planned");
      game.send(after);
    }
    expect(game.send({ type: "computer/crashed" })).toBe(true);
  });

  it("stays \"ready\" for a player who is away, until they look at the monitor", () => {
    const game = work(600);
    game.send({ type: "computer/crashed" });
    game.send({ type: "player/moved-to", place: "coffee-machine" });
    minutes(game, 2);
    game.send({ type: "computer/restarting" });
    minutes(game, 4);
    game.send({ type: "computer/ready" });
    expect(phase(game)).toBe("ready");
    game.send({ type: "player/moved-to", place: "window-loop" });
    expect(phase(game)).toBe("ready");
    game.send({ type: "player/moved-to", place: "desk" });
    expect(phase(game)).toBe("over");
  });

  it("goes on after a reload", () => {
    const game = work(600);
    game.send({ type: "computer/crashed" });
    const again = createGame({ parts, save: game.toSave() });
    expect(phase(again)).toBe("blue");
    expect(again.send({ type: "computer/restarting" })).toBe(true);
  });
});
