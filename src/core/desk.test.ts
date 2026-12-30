import { describe, expect, it } from "vitest";
import { parts } from "../app/parts.ts";
import { cosmetics, type DeskAction, initialLook, newDesk } from "../shared/desk.ts";
import { THEY } from "../shared/people.ts";
import { trays } from "../shared/printer.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import { currentMission, subject } from "../shared/state.ts";
import { cardStatus, type JobStatus } from "../shared/work.ts";
import { reportProgress, progressOption, waitingForBuild } from "../people-and-time/progress.ts";
import type { PeopleState } from "../people-and-time/state.ts";
import type { OwnData } from "../shared/parts.ts";
import { createGame, type RunningGame } from "./game.ts";
import { canOpen, prepareDay, SAVE_FORMAT } from "./save.ts";

const act = (game: RunningGame, action: DeskAction) => game.send({ type: "desk/acted", action });
const intro = { type: "story/signature-created", name: "Alex", pronouns: THEY } as const;
function working(practice = false) {
  const game = createGame({ parts, desk: newDesk(undefined, practice) });
  game.send({ type: "story/commute-finished" });
  game.send(intro);
  game.send({ type: "story/introduction-chosen", introduction: "modest" });
  game.send({ type: "player/moved-to", place: "desk" });
  game.send({ type: "mission/started", mission: "mission-1" });
  return game;
}
const reload = (game: RunningGame) => createGame({ parts, save: structuredClone(game.toSave()) });
const minute = REAL_MS_PER_STORY_MINUTE;
describe("A desk of your own", () => {
  it("migrates a copy of a real save and preserves bytes, pause and unrelated parts", () => {
    const game = working();
    game.ownData("computer").files.write("binary", new Uint8Array([0, 255, 128]));
    game.send({ type: "clock/paused" });
    const saved = game.toSave();
    const { desk, ...state } = saved.state;
    const old = {
      ...saved,
      state,
      format: 1,
      parts: { ...saved.parts, "people-and-time": { ...saved.parts["people-and-time"], version: 2 } },
    };
    const before = structuredClone(old);
    const upgraded = prepareDay(old, parts)!;
    expect(old).toEqual(before);
    expect(upgraded.format).toBe(SAVE_FORMAT);
    expect(canOpen(upgraded, parts)).toBe(true);
    expect(prepareDay(upgraded, parts)).toBe(upgraded);
    expect(upgraded.state.desk).toEqual(desk);
    expect(upgraded.state.clock.paused).toBe(true);
    expect(upgraded.parts.computer!.files["binary"]).toEqual(new Uint8Array([0, 255, 128]));
    expect(prepareDay({ ...saved, state }, parts)).toBeUndefined();
    expect(prepareDay({ ...saved, state: { ...state, desk: {} } }, parts)).toBeUndefined();
    expect(prepareDay({ ...old, format: 99 }, parts)).toBeUndefined();
    expect(prepareDay({ ...old, parts: { ...old.parts, office: { ...old.parts.office, version: 88 } } }, parts)).toBeUndefined();
  });
  it("keeps the reviews and headphones of a day on main, and can open desk days from before music", () => {
    const game = createGame({ parts, toReview: ["a-review"] });
    const saved = game.toSave();
    const { desk, ...withoutDesk } = saved.state;
    const main = prepareDay({
      format: 1,
      state: { ...withoutDesk, player: { ...withoutDesk.player, headphones: true } },
      parts: { ...saved.parts, "people-and-time": { ...saved.parts["people-and-time"], version: 2 } },
    }, parts)!;
    const restored = createGame({ parts, save: main }).getState();
    expect(restored.player.headphones).toBe(true);
    expect(restored.coworkerRequests).toEqual(saved.state.coworkerRequests);
    expect(restored.desk).toEqual(desk);
    const { music, ...olderParts } = saved.parts;
    const beforeMusic = prepareDay({ ...saved, parts: olderParts }, parts)!;
    expect(beforeMusic).toBeDefined();
    // The first selection is random. A fresh player starts stopped at the beginning.
    expect(createGame({ parts, save: beforeMusic }).toSave().parts.music).toEqual({
      version: music!.version, files: {}, state: { song: expect.any(String), playing: false, at: 0, volume: 0.8 },
    });
  });
  it("freezes only the photograph, including reload and manual pause", () => {
    const first = createGame({ parts });
    first.send({ type: "story/commute-finished" });
    act(first, { type: "pass", draft: { ...initialLook, shirt: 2 } });
    first.advance(60 * minute);
    const game = reload(first);
    expect(game.getState().clock.minutes).toBe(540);
    game.send({ type: "clock/paused" });
    expect(act(game, { type: "apply", remember: true })).toBe(false);
    game.send({ type: "clock/resumed" });
    expect(act(game, { type: "apply", remember: true })).toBe(true);
    game.advance(minute);
    expect(game.getState().clock.minutes).toBe(541);
    game.send(intro);
    expect(game.getState().story.stage).toBe("first-standup");
    expect(game.getState().desk.look.shirt).toBe(2);
    expect(act(game, { type: "print" })).toBe(false);
    expect(Object.keys(cosmetics(game.getState().desk))).toEqual(["look", "decor", "unpacked"]);
  });
  it("delivers one strip and preserves it even on an unfinished late day", () => {
    let game = working();
    act(game, { type: "print" });
    expect(act(game, { type: "print" })).toBe(false);
    game.advance(9 * minute);
    game = reload(game);
    expect(game.getState().desk.strip).toBe("tray");
    game.advance(minute);
    expect(game.getState().desk.strip).toBe("mounted");
    expect(act(game, { type: "collect" })).toBe(false);
    game.send({ type: "clock/five-pm-reached" });
    game.send({ type: "story/stayed-late" });
    expect(game.getState().desk.crossed).toBe(true);
    game.send({ type: "story/left-office" });
    expect(game.getState().story.stage).toBe("final-standup");
    expect(game.getState().desk.strip).toBe("mounted");
  });
  it("has no courier at night and a collected strip travels with the player", () => {
    const game = working();
    game.send({ type: "clock/five-pm-reached" });
    game.send({ type: "story/stayed-late" });
    game.send({ type: "player/moved-to", place: "walking" });
    act(game, { type: "print" });
    game.advance(12 * minute);
    expect(game.getState().desk.strip).toBe("tray");
    act(game, { type: "collect" });
    expect(game.getState().desk.strip).toBe("carrying");
    game.send({ type: "player/moved-to", place: "desk" });
    expect(game.getState().desk).toMatchObject({ strip: "mounted", crossed: false });
  });
  it("keeps A’s pin separate from B and yields the desk to a visit", () => {
    const game = working();
    const id = "mission-1";
    act(game, { type: "pin", id, text: "Use the empty list" });
    game.send({ type: "mission/in-review", mission: id });
    game.send({ type: "mission/started", mission: "mission-2" });
    act(game, { type: "focus", id });
    act(game, { type: "view", section: "notes" });
    act(game, { type: "draft", id, text: "Something else" });
    expect(subject(game.getState())).toBe(id);
    expect(currentMission(game.getState())).toBe("mission-2");
    expect(game.getState().missions[id].problemSeen).toBe(false);
    expect(act(game, { type: "pin", id, text: "x".repeat(401) })).toBe(false);
    expect(act(game, { type: "pin", id: "mission-3", text: "Unseen" })).toBe(false);
    game.send({ type: "visit/started", person: "diane", arrivesAt: 540 });
    game.send({ type: "visit/arrived", person: "diane" });
    expect(game.getState().desk.section).toBeNull();
    game.send({ type: "visit/ended", person: "diane" });
    game.send({ type: "site/deployed", commit: "a", solved: [id] });
    game.send({ type: "mission/ticket-closed", mission: id });
    expect(subject(game.getState())).toBe("mission-2");
    const d = reload(game).getState().desk;
    expect(d.pins[id]).toBe("Use the empty list");
    expect(d.drafts[id]).toBe("Something else");
  });
  it("shows a merge as pending, then missing a test, and never closes a ticket from the board", () => {
    const game = working();
    const id = "mission-1";
    const ticket = { ...game.getState().missions[id], untested: true };
    const requests = [{ ticket: id, number: 8, status: "merged" as const, head: "a", merged: { commit: "b" } }] as const;
    expect(cardStatus(id, ticket, { builds: [], requests })).toMatch(/awaiting deployment/);
    const deployed: JobStatus = { number: 3, commit: "b", deployed: true, status: "passed" };
    expect(cardStatus(id, ticket, { builds: [deployed], requests })).toMatch(/requested test/);
    expect(game.getState().missions[id].status).toBe("open");
  });
  it("ties an update to the captured job and accepts an honest failure", () => {
    const game = working();
    const before = game.getState().people.opinion;
    const own = game.ownData("people-and-time") as OwnData<PeopleState>;
    const desk = { game, own };
    const builders = game.ownData("developer-tools") as OwnData<{ builds: JobStatus[] }>;
    const first: JobStatus = { number: 1, commit: "a", mission: "mission-1", status: "running", deployed: false };
    const set = (...builds: JobStatus[]) => builders.setState({ ...builders.getState(), builds });
    set(first);
    reportProgress(desk, 1);
    const deadline = own.getState().report?.until;
    const second = { ...first, number: 2, commit: "b" };
    set(first, second);
    reportProgress(desk, 2);
    expect(waitingForBuild(desk)).toBe(true);
    expect(own.getState().report?.until).toBe(deadline);
    const failed = { ...first, status: "tests failed" as const };
    set(failed, second);
    expect(waitingForBuild(desk)).toBe(false);
    expect(progressOption(desk, [failed, second])?.text).toContain("tests failed");
    reportProgress(desk, 1);
    expect(own.getState().report).toBeNull();
    expect(game.getState().people.opinion).toBe(before);
  });
  it("keeps both blue mugs distinct and the story optional", () => {
    const game = working();
    act(game, { type: "decorate", decor: { ...game.getState().desk.decor, mug: 2 } });
    act(game, { type: "inspect" });
    act(game, { type: "counter" });
    game.send({ type: "clock/minute-passed", minutes: 750 });
    expect(game.getState().desk.lost).toBe("gwen");
    expect(game.getState().desk.decor.mug).toBe(2);
    expect(game.getState().player.coffee.cups).toBe(0);
  });
  it("accepts a real counterexample only on a return day and keeps it across undo", () => {
    const a = { id: 17, file: "notes.txt" },
      b = { id: 18, file: "notes.txt" },
      c = { id: 19, file: "other.txt" };
    expect(trays([a, a]).mismatch).toBe(-1);
    expect(trays([a, b]).mismatch).toBe(1);
    expect(trays([a, c, a]).mismatch).toBe(2);
    expect(trays([a, c, b]).mismatch).toBe(-1);
    expect(trays([a, c, a]).revised).toEqual([a, c]);
    expect(act(working(), { type: "practice", jobs: [a, b] })).toBe(false);
    const game = working(true);
    expect(act(game, { type: "practice", jobs: [a, { ...a, file: "changed" }] })).toBe(false);
    act(game, { type: "practice", jobs: [a, b] });
    expect(act(game, { type: "example" })).toBe(true);
    act(game, { type: "practice", jobs: [] });
    expect(reload(game).getState().desk.example).toEqual([a, b]);
  });
});
