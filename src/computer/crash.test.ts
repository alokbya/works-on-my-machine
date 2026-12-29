// A crash of the computer (PC-6), and sleep, restart and shutdown (PC-9), with the real rules, the real desktop and a fast clock.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGame, type RunningGame } from "../core/game.ts";
import type { GameEvent } from "../shared/events.ts";
import type { OwnData, Parts } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { computerPhase, hasCrashed, isComputerDown, restartDone } from "../shared/state.ts";
import { LAST_CRASH, REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import { startComputer } from "./start.ts";
import { type ComputerState, newComputerState } from "./state.ts";

const part = (id: string, more: object = {}) => ({ id, stateVersion: 1, newState: () => null, createServices: () => ({}), ...more });
const parts = {
  story: part("story"),
  computer: part("computer", { newState: newComputerState, start: startComputer }),
  developerTools: part("developer-tools"),
  reactPreview: part("react-preview"),
  office: part("office"),
  peopleAndTime: part("people-and-time"),
  inventedWeb: part("invented-web"),
  phoneGame: part("phone-game"),
  music: part("music"),
} as unknown as Parts;

beforeEach(() => {
  // Every event that the computer sends has to be possible.
  vi.spyOn(console, "warn").mockImplementation((text: string) => { throw new Error(text); });
  return () => vi.restoreAllMocks();
});

const AT = 11 * 60;
const phase = (game: RunningGame) => game.getState().computer.crash?.phase;
const own = (game: RunningGame) => (game.ownData("computer") as OwnData<ComputerState>).getState();

function until(game: RunningGame, minutes: number): void {
  while (game.getState().clock.minutes < minutes) {
    game.advance(REAL_MS_PER_STORY_MINUTE / 4);
  }
}

/** A player in front of the monitor, with two open windows, one minute before the crash. */
function work(crashAt: number | null = AT): RunningGame {
  const game = createGame({ parts, crashAt: crashAt ?? undefined });
  const events: GameEvent[] = [
    { type: "story/commute-finished" },
    { type: "story/signature-created", name: "Alex", pronouns: THEY },
    { type: "story/introduction-chosen", introduction: "modest" },
    { type: "player/moved-to", place: "desk" },
    { type: "computer/tool-opened", tool: "studio" },
    { type: "computer/tool-opened", tool: "chat" },
  ];
  events.forEach((event) => game.send(event));
  until(game, AT - 1);
  return game;
}

describe("a crash", () => {
  it("takes six story minutes and the open windows, and nothing else", () => {
    const game = work();
    game.send({ type: "chat/message-received", id: "a", from: "gwen", text: "Before" });
    const before = own(game);
    expect(before.windows).toEqual(["studio", "chat"]);
    expect(phase(game)).toBe("planned");
    until(game, AT);
    expect(phase(game)).toBe("blue");
    expect(own(game)).toEqual({ ...before, windows: [], taskBar: [], minimized: [], notices: [] });
    until(game, AT + 2);
    expect(phase(game)).toBe("restarting");
    const done = [0, 1, 2, 3].map((minute) => {
      until(game, AT + 2 + minute);
      return restartDone(game.getState());
    });
    expect(done).toEqual([0, 0.25, 0.5, 0.75]);
    until(game, AT + 6);
    expect(phase(game)).toBe("over");
    game.send({ type: "computer/tool-opened", tool: "studio" });
    expect(own(game).windows).toEqual(["studio"]);
    until(game, 17 * 60);
    expect(phase(game), "once a day").toBe("over");
  });

  it("never comes without a plan", () => {
    const game = work(null);
    until(game, 17 * 60);
    expect(phase(game)).toBeUndefined();
    expect(own(game).windows).toEqual(["studio", "chat"]);
  });

  it("shows afterwards what arrived in the meantime", () => {
    const game = work();
    until(game, AT + 1);
    game.send({ type: "chat/message-received", id: "a", from: "gwen", text: "Hello?" });
    until(game, AT + 6);
    expect(own(game).notices).toMatchObject([{ text: "Hello?" }]);
    expect(own(game).notices[0]!.until).toBeGreaterThan(game.getState().clock.minutes + 0.5);
  });

  it.each<[string, GameEvent, GameEvent]>([
    ["the player's own build", { type: "code/build-started" }, { type: "code/built", outcome: "passed" }],
    ["Build Mule", { type: "build-mule/started", commit: "c" }, { type: "build-mule/finished", commit: "c", outcome: "passed" }],
    ["a player who is away", { type: "player/moved-to", place: "window-loop" }, { type: "player/moved-to", place: "desk" }],
    ["a visit", { type: "visit/started", person: "diane", arrivesAt: AT }, { type: "visit/ended", person: "diane" }],
  ])("waits for %s", (_, before, after) => {
    const game = work();
    game.send(before);
    until(game, AT + 5);
    expect(phase(game)).toBe("planned");
    game.send(after);
    until(game, AT + 6);
    expect(phase(game)).toBe("blue");
  });

  it("does not wait forever for a build that never says how it ended", () => {
    const game = work();
    game.send({ type: "code/build-started" });
    until(game, AT + 12);
    expect(phase(game)).toBe("restarting");
  });

  it("does not come in the last half hour", () => {
    const game = work();
    game.send({ type: "player/looked-at", view: "room" });
    until(game, LAST_CRASH + 1);
    game.send({ type: "player/looked-at", view: "monitor" });
    until(game, 17 * 60);
    expect(phase(game)).toBe("planned");
  });

  it("goes on after a reload", () => {
    const game = work();
    until(game, AT + 3);
    const again = createGame({ parts, save: structuredClone(game.toSave()) });
    expect(phase(again)).toBe("restarting");
    until(again, AT + 6);
    expect(phase(again)).toBe("over");
  });
});

describe("the power of the computer", () => {
  const send = (game: RunningGame, type: GameEvent["type"]) => game.send({ type } as GameEvent);
  const refused = (game: RunningGame, type: GameEvent["type"]) => {
    vi.mocked(console.warn).mockImplementationOnce(() => {});
    return !send(game, type);
  };
  const power = (game: RunningGame) => computerPhase(game.getState());
  const hello: GameEvent = { type: "chat/message-received", id: "a", from: "gwen", text: "Hello?" };

  it("keeps the windows while the computer is asleep, and shows afterwards what arrived", () => {
    const game = work(null);
    const { windows, taskBar } = own(game);
    send(game, "power/asleep");
    game.send(hello); // Deskside is in front, but nobody can see it.
    until(game, AT + 5);
    expect([power(game), hasCrashed(game.getState())]).toEqual(["asleep", false]);
    expect(refused(game, "power/off")).toBe(true);
    send(game, "power/awake");
    expect(power(game)).toBeUndefined();
    expect(game.getState().computer.openTool).toBe("chat");
    expect(own(game)).toMatchObject({ windows, taskBar, notices: [{ text: "Hello?" }] });
    expect(own(game).notices[0]!.until).toBeGreaterThan(game.getState().clock.minutes + 0.5);
  });

  it("closes the windows when it is turned off, stays off, and takes four minutes to start", () => {
    const game = work(null);
    const { browser, blotter } = own(game);
    send(game, "power/off");
    expect(own(game)).toMatchObject({ windows: [], taskBar: [], browser });
    expect(own(game).blotter).toEqual(blotter);
    until(game, AT + 60);
    game.send(hello);
    expect(power(game)).toBe("off");
    expect(refused(game, "power/awake")).toBe(true);
    send(game, "power/starting");
    until(game, AT + 62);
    expect([power(game), restartDone(game.getState())]).toEqual(["restarting", 0.5]);
    until(game, AT + 64);
    expect(power(game)).toBeUndefined();
    expect(own(game).notices).toMatchObject([{ text: "Hello?" }]);
    game.send({ type: "computer/tool-opened", tool: "studio" });
    expect(own(game).windows).toEqual(["studio"]);
  });

  it("starts while the player is away, also after a reload, and waits to be seen", () => {
    const game = work(null);
    send(game, "power/starting");
    game.send({ type: "player/moved-to", place: "coffee-machine" });
    until(game, AT + 1);
    const again = createGame({ parts, save: structuredClone(game.toSave()) });
    until(again, AT + 9);
    expect([power(again), isComputerDown(again.getState())]).toEqual(["ready", false]);
    again.send({ type: "player/moved-to", place: "desk" });
    expect(power(again)).toBeUndefined();
    expect(again.getState().computer).not.toHaveProperty("power");
  });

  it("can only be changed by a player who sits in front of it", () => {
    const game = work(null);
    send(game, "power/off");
    game.send({ type: "player/moved-to", place: "window-loop" });
    expect(refused(game, "power/starting")).toBe(true);
    game.send({ type: "player/moved-to", place: "desk" });
    expect(send(game, "power/starting")).toBe(true);
  });

  it("does not crash while it is off, and still can later", () => {
    const game = work();
    send(game, "power/off");
    until(game, AT + 20);
    expect(phase(game)).toBe("planned");
    send(game, "power/starting");
    until(game, AT + 26);
    expect(phase(game)).toBe("blue");
    expect(hasCrashed(game.getState())).toBe(true);
  });
});
