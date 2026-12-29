import { describe, expect, it } from "vitest";
import { readCoworkerRequests } from "../../checks/coworker-request-format.ts";
import { readContent } from "../../checks/files.ts";
import { parts } from "../app/parts.ts";
import { readMission } from "../shared/formats/mission.ts";
import { DIFFICULTIES, MISSION_IDS, type MissionId } from "../shared/missions.ts";
import { createGame } from "./game.ts";
import { chooseCoworkerRequests, chooseMissions, type Played, withToday } from "./todays-missions.ts";

const content = readContent();
const missions = Object.fromEntries(MISSION_IDS.map((id) => [id, readMission(content, id)])) as Record<MissionId, ReturnType<typeof readMission>>;
const difficulties = (ids: readonly MissionId[]) => ids.map((id) => missions[id].difficulty);

describe("the tickets of a new day", () => {
  it("are one of each difficulty, from easy to hard, whatever chance says", () => {
    for (const chance of [0, 0.3, 0.6, 0.999999]) {
      expect(difficulties(chooseMissions(missions, {}, () => chance))).toEqual(DIFFICULTIES);
    }
    const seen = new Set([0, 0.5, 0.999999].flatMap((chance) => chooseMissions(missions, {}, () => chance)));
    expect([...seen].sort()).toEqual(MISSION_IDS);
  });

  it("are others than the day before, and every ticket has its turn before one comes back", () => {
    let played: Played = {};
    const days: MissionId[][] = [];
    for (let day = 0; day < 6; day++) {
      const today = chooseMissions(missions, played);
      const { state } = createGame({ parts, missions, today }).toSave();
      const finished = Object.fromEntries(MISSION_IDS.map((id) => [id, { ...state.missions[id], status: today.includes(id) ? "closed" : "waiting" }]));
      played = withToday(played, { ...state, missions: finished as typeof state.missions });
      days.push(today);
    }
    for (const difficulty of DIFFICULTIES) {
      const order = days.map((today) => today[difficulty - 1]!);
      const { length } = MISSION_IDS.filter((id) => missions[id].difficulty === difficulty);
      for (let start = 0; start < order.length; start += length) {
        expect(new Set(order.slice(start, start + length)).size).toBe(length);
      }
    }
  });

  it("count only once the player has seen them", () => {
    const { state } = createGame({ parts, missions, today: ["mission-4", "mission-2", "mission-6"] }).toSave();
    const early = { ...state, missions: { ...state.missions, "mission-4": { ...state.missions["mission-4"], status: "open" as const } } };
    expect(withToday({ "mission-4": 1, "mission-1": 2 }, early)).toEqual({ "mission-4": 2, "mission-1": 2 });
  });

  it("are the only ones that the game knows", () => {
    const today: MissionId[] = ["mission-4", "mission-2", "mission-6"];
    const game = createGame({ parts, missions, today });
    expect(Object.keys(game.missions)).toEqual(today);
    expect(createGame({ parts, missions, save: game.toSave() }).getState().today).toEqual(today);
  });
});

describe("the coworkers' pull requests of a new day (PC-14)", () => {
  const requests = readCoworkerRequests(content);
  const programs = [...new Set(Object.values(requests).map(({ repository }) => repository))];

  it("are one for each program, in an order that chance decides", () => {
    const days = [0, 0.4, 0.6, 0.999999].map((chance) => chooseCoworkerRequests(requests, {}, () => chance));
    for (const day of days) {
      expect(day.map((id) => requests[id]!.repository).sort()).toEqual([...programs].sort());
    }
    expect(new Set(days.map((day) => requests[day[0]!]!.repository)).size).toBe(programs.length);
  });

  it("all have their turn before one comes back, and count only once the player has seen them", () => {
    let played: Played = {};
    const seen: string[] = [];
    for (let day = 0; day < Object.keys(requests).length / programs.length; day++) {
      const toReview = chooseCoworkerRequests(requests, played);
      const { state } = createGame({ parts, missions, coworkerRequests: requests, toReview }).toSave();
      expect(withToday(played, state)).toEqual(played);
      played = withToday(played, { ...state, coworkerRequests: state.coworkerRequests!.map((request) => ({ ...request, status: "open" as const })) });
      seen.push(...toReview);
    }
    expect(seen.sort()).toEqual(Object.keys(requests).sort());
  });

  it("are the only ones that the game knows, also after a reload", () => {
    const [id] = Object.keys(requests) as [string];
    const game = createGame({ parts, missions, coworkerRequests: requests, toReview: [id] });
    expect(Object.keys(game.coworkerRequests)).toEqual([id]);
    expect(Object.keys(createGame({ parts, missions, coworkerRequests: requests, save: game.toSave() }).coworkerRequests)).toEqual([id]);
  });
});
