import { describe, expect, it, vi } from "vitest";
import { parts } from "../app/parts.ts";
import { createGame, type RunningGame } from "../core/game.ts";
import { exampleMission } from "../core/example-mission.ts";
import type { GameEvent } from "../shared/events.ts";
import type { Mission } from "../shared/formats/mission.ts";
import { FIRST_MISSIONS, type MissionId } from "../shared/missions.ts";
import { THEY } from "../shared/people.ts";
import { currentMission } from "../shared/state.ts";
import type { Introduction } from "../shared/story.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import { resultOf } from "./score.ts";
import type { StoryState } from "./state.ts";

const allMissions: Partial<Record<MissionId, Mission>> = Object.fromEntries(FIRST_MISSIONS.map((id) => [id, {
  ...exampleMission,
  problemSeenWhen: [
    { event: "site/page-opened", path: `/${id}` },
    { event: "code/file-opened", path: `${id}.cs` },
  ],
}]));

/** Only Story's own part runs here, so that the chat and the visits of other parts do not change the numbers. */
const storyOnly = Object.fromEntries(Object.entries(parts).map(([name, part]) => [
  name,
  part.id === "story" ? part : { ...part, start: () => {} },
])) as unknown as typeof parts;

function startWork(missions = allMissions, introduction: Introduction = "modest"): RunningGame {
  const game = createGame({ parts: storyOnly, missions });
  send(
    game,
    { type: "story/commute-finished" },
    { type: "story/signature-created", name: "Alex", pronouns: THEY },
    { type: "story/introduction-chosen", introduction },
  );
  return game;
}

function send(game: RunningGame, ...events: GameEvent[]): void {
  for (const event of events) {
    expect(game.send(event), event.type).toBe(true);
  }
}

const statuses = (game: RunningGame) => FIRST_MISSIONS.map((id) => game.getState().missions[id].status);
const facts = (game: RunningGame) => (game.ownData("story").getState() as StoryState).facts;
const solve = (game: RunningGame, mission: MissionId) =>
  send(game, { type: "site/deployed", commit: mission, solved: [mission] }, { type: "mission/ticket-closed", mission });
const pass = (game: RunningGame, minutes: number) => game.advance(minutes * REAL_MS_PER_STORY_MINUTE);

describe("the order of the missions", () => {
  it("starts the first one after standup, and each next one when a ticket is closed", () => {
    const game = startWork();
    expect(statuses(game)).toEqual(["open", "waiting", "waiting"]);
    solve(game, "mission-1");
    expect(statuses(game)).toEqual(["closed", "open", "waiting"]);
    solve(game, "mission-2");
    solve(game, "mission-3");
    expect(statuses(game)).toEqual(["closed", "closed", "closed"]);
  });

  it("starts the next one while a pull request for the last one waits, and never two for one push (PC-11)", () => {
    const game = startWork();
    send(game, { type: "mission/in-review", mission: "mission-1" });
    expect(statuses(game)).toEqual(["open", "open", "waiting"]);
    send(game, { type: "mission/needs-work", mission: "mission-1", because: "build" }, { type: "mission/in-review", mission: "mission-1" });
    expect(statuses(game)).toEqual(["open", "open", "waiting"]);
    solve(game, "mission-1");
    expect(statuses(game)).toEqual(["closed", "open", "waiting"]);
    send(game, { type: "mission/in-review", mission: "mission-2" });
    expect(statuses(game)).toEqual(["closed", "open", "open"]);
  });

  it("goes on after 5 pm for a player who stays late", () => {
    const game = startWork();
    pass(game, 480);
    send(game, { type: "story/stayed-late" });
    solve(game, "mission-1");
    expect(statuses(game)).toEqual(["closed", "open", "waiting"]);
  });

  it("starts nothing that nobody has written, and starts it in a saved game once it is written", () => {
    const { "mission-1": first } = allMissions;
    const game = startWork({ "mission-1": first! });
    solve(game, "mission-1");
    expect(statuses(game)).toEqual(["closed", "waiting", "waiting"]);
    const later = createGame({ parts: storyOnly, missions: allMissions, save: game.toSave() });
    expect(statuses(later)).toEqual(["closed", "open", "waiting"]);
  });
});

describe("a ticket that is closed before the merge (PC-11)", () => {
  const closeEarly = (mission: MissionId): GameEvent[] => [{ type: "mission/in-review", mission }, { type: "mission/closed-early", mission }];
  const refuses = (game: RunningGame, event: GameEvent) => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const isRefused = !game.send(event);
    warning.mockRestore();
    return isRefused;
  };

  it("needs a pull request, and is not done until the test site has it", () => {
    const game = startWork();
    expect(refuses(game, { type: "mission/closed-early", mission: "mission-1" })).toBe(true);
    send(game, ...closeEarly("mission-1"));
    expect(refuses(game, { type: "mission/closed-early", mission: "mission-1" }), "it is closed already").toBe(true);
    expect(statuses(game)).toEqual(["open", "open", "waiting"]);
    expect(currentMission(game.getState())).toBe("mission-2");
    solve(game, "mission-1");
    expect(statuses(game)).toEqual(["closed", "open", "waiting"]);
  });

  it("can be closed while the build of its branch is red, and then the next one arrives", () => {
    const game = startWork();
    send(game, { type: "mission/in-review", mission: "mission-1" }, { type: "mission/needs-work", mission: "mission-1", because: "build" });
    expect(currentMission(game.getState())).toBe("mission-1");
    send(game, { type: "mission/closed-early", mission: "mission-1" });
    expect(currentMission(game.getState())).toBe("mission-2");
  });

  it("comes first again when it opens again", () => {
    const game = startWork();
    send(game, ...closeEarly("mission-1"), { type: "site/deployed", commit: "abc", solved: [] }, { type: "mission/needs-work", mission: "mission-1", because: "not solved", reopened: true });
    expect(currentMission(game.getState())).toBe("mission-1");
    expect(refuses(game, { type: "mission/closed-early", mission: "mission-1" }), "its pull request is merged").toBe(true);
  });

  it("does not keep the player at work", () => {
    const game = startWork();
    send(game, ...closeEarly("mission-1"), ...closeEarly("mission-2"), { type: "mission/in-review", mission: "mission-3" });
    expect(refuses(game, { type: "story/left-office" })).toBe(true);
    send(game, { type: "mission/closed-early", mission: "mission-3" }, { type: "story/left-office" });
    expect(resultOf(game.getState(), allMissions).closed, "nothing is merged").toBe(0);
  });
});

describe("seeing the problem (BRK-3)", () => {
  const seen = (game: RunningGame) => FIRST_MISSIONS.map((id) => game.getState().missions[id].problemSeen);

  it("counts a page or a file that the open mission names, and nothing else", () => {
    const game = startWork();
    send(game, { type: "site/page-opened", path: "/other", crashed: true }, { type: "code/file-opened", path: "mission-2.cs" });
    expect(seen(game)).toEqual([false, false, false]);
    send(game, { type: "site/page-opened", path: "/mission-1", crashed: true });
    expect(seen(game)).toEqual([true, false, false]);
    solve(game, "mission-1");
    send(game, { type: "code/file-opened", path: "mission-2.cs" });
    expect(seen(game)).toEqual([true, true, false]);
  });

  it("tells the game only once", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    const game = startWork();
    send(game, { type: "site/page-opened", path: "/mission-1", crashed: true }, { type: "site/page-opened", path: "/mission-1", crashed: true });
    expect(warning).not.toHaveBeenCalled();
    warning.mockRestore();
  });
});

describe("the introduction (STU-1)", () => {
  it.each([["confident", 55], ["modest", 52], ["joking", 53]] as const)("%s: the opinion starts at %i", (introduction, opinion) => {
    expect(startWork(allMissions, introduction).getState().people.opinion).toBe(opinion);
  });
});

describe("the facts of the day", () => {
  it("remembers when the player went home, although the clock then shows Wednesday", () => {
    const game = startWork();
    pass(game, 480);
    send(game, { type: "story/stayed-late" });
    pass(game, 95);
    send(game, { type: "story/left-office" });
    expect(game.getState().clock).toMatchObject({ day: "wednesday", minutes: 540 });
    expect(facts(game).leftAt).toBe(17 * 60 + 95);
  });

  it("counts builds, searches, breaks and visits", () => {
    const game = startWork();
    send(
      game,
      { type: "code/built", outcome: "did not compile" },
      { type: "code/built", outcome: "passed" },
      { type: "web/searched", query: "nullable" },
      { type: "break/finished", kind: "coffee" },
      { type: "visit/started", person: "diane", arrivesAt: 542 },
      { type: "visit/arrived", person: "diane" },
    );
    expect(facts(game)).toMatchObject({ builds: 2, failedBuilds: 1, searches: 1, breaks: 1, visits: 1 });
  });
});

describe("Wednesday morning (PC-11)", () => {
  const morning = (game: RunningGame) => (game.ownData("story").getState() as StoryState).morning;
  const goHome = () => {
    const game = startWork();
    send(game, { type: "mission/in-review", mission: "mission-1" });
    pass(game, 480);
    send(game, { type: "story/left-office" });
    return game;
  };

  it("waits until Marcus has read what was left, and counts a ticket that his merge closes", () => {
    const game = goHome();
    expect(morning(game)).toBeUndefined();
    send(
      game,
      { type: "site/deployed", commit: "abc", solved: ["mission-1"] },
      { type: "mission/ticket-closed", mission: "mission-1" },
      { type: "pull-request/morning-over", merged: [{ number: 1, mission: "mission-1" }], left: [{ number: 2, mission: null, because: "build" }] },
    );
    expect(morning(game)).toEqual({ merged: ["mission-1"], left: ["build"] });
    expect(statuses(game)).toEqual(["closed", "open", "waiting"]);
    send(game, { type: "story/update-given", update: "straightforward" });
  });

  it("remembers which tickets are open again", () => {
    const game = goHome();
    send(game, { type: "pull-request/morning-over", merged: [], left: [{ number: 1, mission: "mission-1", because: "build" }], reopened: ["mission-1"] });
    expect(morning(game)).toEqual({ merged: [], left: ["build"], reopened: ["mission-1"] });
  });

  it("closes no ticket after the player's update", () => {
    const game = goHome();
    send(game, { type: "site/deployed", commit: "abc", solved: ["mission-1"] }, { type: "story/update-given", update: "straightforward" });
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(game.send({ type: "mission/ticket-closed", mission: "mission-1" })).toBe(false);
    warning.mockRestore();
  });
});
