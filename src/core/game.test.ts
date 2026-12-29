import { describe, expect, it, vi } from "vitest";
import { parts } from "../app/parts.ts";
import type { GameEvent } from "../shared/events.ts";
import { FIRST_MISSIONS } from "../shared/missions.ts";
import type { Parts } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { coffeeHelps } from "../shared/state.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import { createGame, type RunningGame } from "./game.ts";

const minutes = (count: number) => count * REAL_MS_PER_STORY_MINUTE;

const untilWork: readonly GameEvent[] = [
  { type: "story/commute-finished" },
  { type: "story/signature-created", name: " Alex ", pronouns: THEY },
  { type: "story/introduction-chosen", introduction: "modest" },
];

function startWork(changed: Partial<Parts> = {}): RunningGame {
  const game = createGame({ parts: { ...parts, ...changed } });
  for (const event of untilWork) {
    expect(game.send(event)).toBe(true);
  }
  return game;
}

/** Sends an event that the game should drop. The game says so in the console, which would clutter the test output. */
function refuses(game: RunningGame, event: GameEvent): boolean {
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  const before = game.getState();
  const accepted = game.send(event);
  expect(warning).toHaveBeenCalledOnce();
  warning.mockRestore();
  return !accepted && game.getState() === before;
}

describe("the player's names (DAY-3)", () => {
  const names = ({ name, fullName }: { name: string; fullName: string }) => [name, fullName];

  it("are the same without a full name, and can change after the signature", () => {
    const game = createGame({ parts });
    expect(refuses(game, { type: "story/names-changed", name: "Al", fullName: "Alex Rivera" })).toBe(true);
    game.send({ type: "story/commute-finished" });
    game.send({ type: "story/signature-created", name: " Alex ", fullName: " Alex Rivera ", pronouns: THEY });
    expect(names(game.getState().player)).toEqual(["Alex", "Alex Rivera"]);
    expect(names(startWork().getState().player)).toEqual(["Alex", "Alex"]);
    expect(game.send({ type: "story/names-changed", name: "Al ", fullName: "Alexandra Rivera" })).toBe(true);
    expect(names(game.getState().player)).toEqual(["Al", "Alexandra Rivera"]);
    expect(refuses(game, { type: "story/names-changed", name: " ", fullName: "Alex Rivera" })).toBe(true);
  });
});

describe("the phone and the headphones (OFF-6, OFF-9)", () => {
  it("lets the player take the phone out anywhere, but not during a talk", () => {
    const game = startWork();
    for (const place of ["walking", "coffee-machine", "bathroom-stall", "desk"] as const) {
      game.send({ type: "player/moved-to", place });
      expect(game.send({ type: "player/picked-up", item: "phone" }), place).toBe(true);
      game.send({ type: "player/put-down" });
    }
    game.send({ type: "player/moved-to", place: "walking" });
    expect(refuses(game, { type: "player/picked-up", item: "notebook" }), "the notebook stays on the desk").toBe(true);
    game.send({ type: "player/picked-up", item: "phone" });
    game.send({ type: "talk/started" });
    expect(game.getState().player.holding).toBeNull();
    expect(refuses(game, { type: "player/picked-up", item: "phone" })).toBe(true);
    game.send({ type: "talk/ended" });
    expect(game.getState().people).not.toHaveProperty("talking");
    expect(game.send({ type: "player/picked-up", item: "phone" })).toBe(true);
  });

  it("remembers what is open on the phone, also after a flight of the pigeon", () => {
    const game = startWork();
    expect(refuses(game, { type: "phone/app-opened", app: "pigeon" }), "the phone is in the pocket").toBe(true);
    game.send({ type: "player/picked-up", item: "phone" });
    game.send({ type: "phone/app-opened", app: "pigeon" });
    game.send({ type: "phone/game-finished", score: 7 });
    game.send({ type: "player/put-down" });
    expect(game.getState().phone).toEqual({ bestScore: 7, app: "pigeon" });
  });

  it("keeps the headphones on until the player is back at the desk, or goes home", () => {
    const game = startWork();
    game.send({ type: "player/moved-to", place: "walking" });
    expect(refuses(game, { type: "headphones/put-on" })).toBe(true);
    game.send({ type: "player/moved-to", place: "desk" });
    expect(refuses(game, { type: "headphones/taken-off" })).toBe(true);
    expect(game.send({ type: "headphones/put-on" })).toBe(true);
    expect(refuses(game, { type: "headphones/put-on" })).toBe(true);
    game.send({ type: "player/moved-to", place: "window-loop" });
    expect(refuses(game, { type: "headphones/taken-off" })).toBe(true);
    expect(game.getState().player.headphones).toBe(true);
    game.advance(minutes(8 * 60));
    game.send({ type: "story/left-office" });
    expect(game.getState().player.headphones).toBe(false);
  });
});

describe("the clock (DAY-6, DAY-7)", () => {
  it("runs one game hour in ten real minutes", () => {
    const game = startWork();
    game.advance(10 * 60_000);
    expect(game.getState().clock.minutes).toBe(10 * 60);
  });

  it("stands still during the commute and while paused", () => {
    const game = createGame({ parts });
    game.advance(minutes(5));
    expect(game.getState().clock.minutes).toBe(9 * 60);

    const working = startWork();
    working.send({ type: "clock/paused" });
    working.advance(minutes(5));
    expect(working.getState().clock.minutes).toBe(9 * 60);
  });

  it("announces every minute once, also when the clock moves in small steps", () => {
    const game = startWork();
    const heard: number[] = [];
    game.listen((event) => {
      if (event.type === "clock/minute-passed") {
        heard.push(event.minutes);
      }
    });
    for (let step = 0; step < 120; step++) {
      game.advance(250);
    }
    game.advance(minutes(2));
    expect(heard).toEqual([541, 542, 543, 544, 545]);
  });

  it("stops at 5 pm for the choice to stay or leave (DAY-8)", () => {
    const game = startWork();
    game.advance(minutes(1000));
    expect(game.getState().story.stage).toBe("five-pm");
    game.advance(minutes(10));
    expect(game.getState().clock.minutes).toBe(17 * 60);
  });
});

describe("a coffee (BRK-4)", () => {
  const drink = (game: RunningGame) => expect(game.send({ type: "break/finished", kind: "coffee" })).toBe(true);
  const time = (game: RunningGame) => game.getState().clock.minutes - 9 * 60;

  it("makes the next 30 story minutes last 40 normal ones", () => {
    const game = startWork();
    drink(game);
    game.advance(minutes(20));
    expect(time(game)).toBe(15);
    game.advance(minutes(20));
    expect(time(game)).toBe(30);
    game.advance(minutes(10));
    expect(time(game)).toBe(40);
  });

  it("ends at the same moment in one large step and in many small ones", () => {
    const [large, small] = [startWork(), startWork()];
    [large, small].forEach(drink);
    large.advance(minutes(50));
    for (let step = 0; step < 50 * 40; step++) {
      small.advance(250);
    }
    expect(time(large)).toBe(40);
    expect(time(small)).toBeCloseTo(40, 3);
  });

  it("helps half as long the second time, and not at all after that", () => {
    const game = startWork();
    const helpsFor = () => game.getState().player.coffee.helpsUntil - game.getState().clock.minutes;
    drink(game);
    game.advance(minutes(20));
    expect(helpsFor()).toBe(15);
    drink(game);
    expect(helpsFor()).toBe(30); // Nothing of the first cup is lost.
    game.advance(minutes(40));
    expect(helpsFor()).toBe(0);
    drink(game);
    game.advance(minutes(10));
    expect(time(game)).toBe(55);
    expect(game.getState().player.coffee.cups).toBe(3);
  });

  it("comes only from coffee, and is over the next morning", () => {
    const game = startWork();
    game.send({ type: "break/finished", kind: "window-loop" });
    game.send({ type: "break/finished", kind: "bathroom" });
    expect(coffeeHelps(game.getState())).toBe(false);
    game.advance(minutes(480));
    game.send({ type: "story/stayed-late" });
    drink(game);
    expect(coffeeHelps(game.getState())).toBe(true);
    game.send({ type: "story/left-office" });
    expect(coffeeHelps(game.getState())).toBe(false);
  });
});

describe("the day", () => {
  it("allows nothing else until the first standup ends (DAY-5)", () => {
    const game = createGame({ parts });
    game.send(untilWork[0]!);
    expect(refuses(game, { type: "player/moved-to", place: "coffee-machine" })).toBe(true);
    game.send(untilWork[1]!);
    expect(refuses(game, { type: "computer/tool-opened", tool: "studio" })).toBe(true);
    expect(game.getState().player).toMatchObject({ name: "Alex", place: "standup-area" });
  });

  it("goes on after 5 pm in an empty office, and then to the next morning (DAY-9)", () => {
    const game = startWork();
    game.advance(minutes(480));
    game.send({ type: "story/stayed-late" });
    game.advance(minutes(30));
    expect(game.getState().clock.minutes).toBe(17.5 * 60);
    expect(game.getState().people.whereabouts.diane.place).toBe("gone-home");
    game.send({ type: "story/left-office" });
    expect(game.getState().clock).toMatchObject({ day: "wednesday", minutes: 9 * 60 });
    expect(game.getState().story).toMatchObject({ stage: "final-standup", stayedLate: true });
  });

  it("lets the player leave early only when all three tickets are closed (DAY-10)", () => {
    const game = startWork();
    game.send({ type: "site/deployed", commit: "abc", solved: FIRST_MISSIONS });
    for (const mission of FIRST_MISSIONS) {
      expect(refuses(game, { type: "story/left-office" })).toBe(true);
      game.send({ type: "mission/started", mission });
      game.send({ type: "mission/ticket-closed", mission });
    }
    expect(game.send({ type: "story/left-office" })).toBe(true);
  });

  it("closes a ticket only when the test site runs code that solves it", () => {
    const game = startWork();
    game.send({ type: "mission/started", mission: "mission-1" });
    game.send({ type: "site/deployed", commit: "abc", solved: [] });
    expect(refuses(game, { type: "mission/ticket-closed", mission: "mission-1" })).toBe(true);
  });

  it("remembers when only the test is missing that a ticket asks for, until a later build has it (PC-13)", () => {
    const game = startWork();
    const progress = () => game.getState().missions["mission-1"];
    game.send({ type: "mission/started", mission: "mission-1" });
    game.send({ type: "site/deployed", commit: "abc", solved: [], untested: ["mission-1"] });
    expect(progress()).toMatchObject({ solved: false, untested: true });
    expect(game.getState().missions["mission-2"]).toMatchObject({ solved: false, untested: false });
    expect(refuses(game, { type: "mission/ticket-closed", mission: "mission-1" })).toBe(true);
    game.send({ type: "site/deployed", commit: "abd", solved: ["mission-1"] });
    expect(progress()).toMatchObject({ solved: true, untested: false });
    expect(game.send({ type: "mission/ticket-closed", mission: "mission-1" })).toBe(true);
  });

  it("closes no ticket during the choice at 5 pm (DAY-8)", () => {
    const game = startWork();
    game.send({ type: "mission/started", mission: "mission-1" });
    game.send({ type: "site/deployed", commit: "abc", solved: ["mission-1"] });
    game.advance(minutes(480));
    expect(refuses(game, { type: "mission/ticket-closed", mission: "mission-1" })).toBe(true);
    game.send({ type: "story/stayed-late" });
    expect(game.send({ type: "mission/ticket-closed", mission: "mission-1" })).toBe(true);
  });
});

describe("hints (BRK-2, BRK-3)", () => {
  it("gives three hints at most, and none before the player has seen the problem", () => {
    const game = startWork();
    const hint: GameEvent = { type: "mission/hint-given", mission: "mission-1" };
    game.send({ type: "mission/started", mission: "mission-1" });
    expect(refuses(game, hint)).toBe(true);
    game.send({ type: "mission/problem-seen", mission: "mission-1" });
    expect([game.send(hint), game.send(hint), game.send(hint)]).toEqual([true, true, true]);
    expect(refuses(game, hint)).toBe(true);
  });
});

describe("visits (PPL-2, PPL-3)", () => {
  it("makes the player look away from the monitor until the visit ends", () => {
    const game = startWork();
    game.send({ type: "player/moved-to", place: "desk" });
    game.send({ type: "visit/started", person: "diane", arrivesAt: 542 });
    expect(game.getState().player.view).toBe("monitor");
    game.send({ type: "visit/arrived", person: "diane" });
    expect(game.getState().player.view).toBe("room");
    expect(refuses(game, { type: "player/looked-at", view: "monitor" })).toBe(true);
    game.send({ type: "visit/ended", person: "diane" });
    expect(game.send({ type: "player/looked-at", view: "monitor" })).toBe(true);
  });

  it("takes the notebook out of the player's hands, and keeps it closed until the visit ends", () => {
    const game = startWork();
    game.send({ type: "player/moved-to", place: "desk" });
    game.send({ type: "player/picked-up", item: "notebook" });
    game.send({ type: "visit/started", person: "diane", arrivesAt: 542 });
    game.send({ type: "visit/arrived", person: "diane" });
    expect(game.getState().player.holding).toBeNull();
    expect(refuses(game, { type: "player/picked-up", item: "notebook" })).toBe(true);
    game.send({ type: "visit/ended", person: "diane" });
    expect(game.send({ type: "player/picked-up", item: "notebook" })).toBe(true);
  });

  it("does not interrupt the phone game in the bathroom", () => {
    const game = startWork();
    game.send({ type: "player/moved-to", place: "bathroom-stall" });
    game.send({ type: "player/picked-up", item: "phone" });
    game.send({ type: "visit/started", person: "diane", arrivesAt: 542 });
    game.send({ type: "visit/arrived", person: "diane" });
    expect(game.getState().player.holding).toBe("phone");
  });

  it("takes the phone out of the player's hands at the desk", () => {
    const game = startWork();
    game.send({ type: "player/moved-to", place: "desk" });
    game.send({ type: "player/picked-up", item: "phone" });
    game.send({ type: "visit/started", person: "diane", arrivesAt: 542 });
    game.send({ type: "visit/arrived", person: "diane" });
    expect(game.getState().player.holding).toBeNull();
    expect(refuses(game, { type: "player/picked-up", item: "phone" })).toBe(true);
    expect(refuses(game, { type: "phone/app-opened", app: "music" })).toBe(true);
  });

  it("keeps the visitor waiting when the desk is empty", () => {
    const game = startWork();
    game.send({ type: "player/moved-to", place: "coffee-machine" });
    game.send({ type: "visit/started", person: "diane", arrivesAt: 542 });
    game.send({ type: "visit/arrived", person: "diane" });
    game.send({ type: "player/moved-to", place: "desk" });
    expect(game.getState().people.visitor).toEqual({ person: "diane", arrived: true });
    expect(game.getState().player.view).toBe("room");
  });
});

describe("coworkers' pull requests (PC-14)", () => {
  const remark = { file: "A.cs", line: 1, concern: "crash" } as const;
  const review = { type: "coworker-request/reviewed", request: "a-60", approves: false, remarks: [remark] } as const;
  const startWithRequests = () => {
    const game = createGame({ parts, toReview: ["a-60", "b-70"] });
    untilWork.forEach((event) => game.send(event));
    return game;
  };
  const statusOf = (game: RunningGame) => game.getState().coworkerRequests!.map(({ status }) => status);

  it("open during the workday, once each, and only those of this day", () => {
    const early = createGame({ parts, toReview: ["a-60"] });
    expect(refuses(early, { type: "coworker-request/opened", request: "a-60" })).toBe(true);
    const game = startWithRequests();
    expect(refuses(game, { type: "coworker-request/opened", request: "c-80" })).toBe(true);
    expect(game.send({ type: "coworker-request/opened", request: "b-70" })).toBe(true);
    expect(refuses(game, { type: "coworker-request/opened", request: "b-70" })).toBe(true);
    expect(statusOf(game)).toEqual(["planned", "open"]);
  });

  it("take one review from the player, with something in it, before anybody else begins", () => {
    const game = startWithRequests();
    expect(refuses(game, review)).toBe(true);
    game.send({ type: "coworker-request/opened", request: "a-60" });
    game.send({ type: "coworker-request/opened", request: "b-70" });
    expect(refuses(game, { ...review, remarks: [] })).toBe(true);
    expect(refuses(game, { ...review, remarks: [remark, remark, remark, remark] })).toBe(true);
    expect(game.send(review)).toBe(true);
    expect(refuses(game, { ...review, approves: true })).toBe(true);
    expect(game.getState().coworkerRequests![0]!.review).toMatchObject({ approves: false, remarks: [remark] });
    game.send({ type: "coworker-request/commented", request: "b-70", from: "marcus", text: "Hm." });
    expect(refuses(game, { ...review, request: "b-70" })).toBe(true);
  });

  it("get one correction at most, and nothing after the merge", () => {
    const game = startWithRequests();
    game.send({ type: "coworker-request/opened", request: "a-60" });
    expect(game.send({ type: "coworker-request/corrected", request: "a-60" })).toBe(true);
    expect(refuses(game, { type: "coworker-request/corrected", request: "a-60" })).toBe(true);
    expect(game.send({ type: "coworker-request/merged", request: "a-60" })).toBe(true);
    expect(refuses(game, { type: "coworker-request/merged", request: "a-60" })).toBe(true);
    expect(refuses(game, { type: "coworker-request/commented", request: "a-60", from: "sam", text: "Late." })).toBe(true);
    expect(refuses(game, review)).toBe(true);
    expect(statusOf(game)).toEqual(["merged", "planned"]);
  });

  it("are missing on a day from an earlier version, which goes on as before", () => {
    const save = startWork().toSave();
    const { coworkerRequests: _, ...state } = save.state;
    const game = createGame({ parts, save: { ...save, state } });
    expect(game.getState().story.stage).toBe("work");
    expect(refuses(game, { type: "coworker-request/opened", request: "a-60" })).toBe(true);
    expect(game.coworkerRequests).toEqual({});
  });
});

describe("events between parts", () => {
  it("lets every part hear one event before the next, in order, even if a listener sends more", () => {
    const game = createGame({ parts });
    const heard: string[] = [];
    game.listen((event) => {
      if (event.type === "story/commute-finished") {
        game.send({ type: "opinion/changed", by: 5, reason: "on time" });
      }
    });
    game.listen((event) => heard.push(event.type));
    game.send(untilWork[0]!);
    expect(heard).toEqual(["story/commute-finished", "story/stage-entered", "opinion/changed"]);
    expect(game.getState().people.opinion).toBe(55);
  });

  it("tells a listener whether its event will be possible after the ones that already wait", () => {
    const game = startWork();
    const answers: boolean[] = [];
    game.listen((event) => {
      if (event.type === "mission/started") {
        answers.push(game.send({ type: "mission/problem-seen", mission: "mission-1" }));
        answers.push(game.send({ type: "mission/hint-given", mission: "mission-1" }));
        answers.push(game.send({ type: "mission/ticket-closed", mission: "mission-1" }));
      }
    });
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    game.send({ type: "mission/started", mission: "mission-1" });
    warning.mockRestore();
    expect(answers).toEqual([true, true, false]);
    expect(game.getState().missions["mission-1"].hintsGiven).toBe(1);
  });

  it("lets every part hear the events that another part sends while it starts", () => {
    const heard: string[] = [];
    createGame({
      parts: {
        ...parts,
        story: { ...parts.story, start: (game) => void game.send({ type: "opinion/changed", by: 1, reason: "test" }) },
        phoneGame: { ...parts.phoneGame, start: (game) => void game.listen((event) => heard.push(event.type)) },
      },
    });
    expect(heard).toEqual(["opinion/changed"]);
  });

  it("starts the other parts when one part cannot start", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const started = vi.fn();
    const game = createGame({
      parts: {
        ...parts,
        story: { ...parts.story, start: () => { throw new Error("broken part"); } },
        phoneGame: { ...parts.phoneGame, start: started },
      },
    });
    expect(started).toHaveBeenCalledOnce();
    expect(game.send(untilWork[0]!)).toBe(true);
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });

  it("goes on when one part fails", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const game = createGame({ parts });
    const heard: string[] = [];
    game.listen(() => {
      throw new Error("broken part");
    });
    game.listen((event) => heard.push(event.type));
    game.send(untilWork[0]!);
    expect(heard).toContain("story/commute-finished");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("keeps the opinion between 0 and 100", () => {
    const game = startWork();
    game.send({ type: "opinion/changed", by: -80, reason: "test" });
    expect(game.getState().people.opinion).toBe(0);
    game.send({ type: "opinion/changed", by: 300, reason: "test" });
    expect(game.getState().people.opinion).toBe(100);
  });

  it("lets Story wait for the compiler before anyone has built it (DAY-1)", async () => {
    await expect(createGame({ parts }).services.csharp.start()).resolves.toBeUndefined();
  });

  it("names the missing service when a part uses one that is not built yet", () => {
    expect(() => createGame({ parts }).services.database.copy()).toThrow('"database" is not built yet');
  });
});
