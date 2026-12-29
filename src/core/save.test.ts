import { describe, expect, it, vi } from "vitest";
import { parts } from "../app/parts.ts";
import type { OwnData, Parts } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { createGame } from "./game.ts";
import { canOpen, keepSaved, type Save, type SaveStorage } from "./save.ts";

/** Behaves like IndexedDB: keeps a copy, and takes a moment. */
function createMemoryStorage() {
  let stored: unknown;
  let writes = 0;
  const storage: SaveStorage = {
    load: async () => structuredClone(stored),
    store: async (save) => {
      const copy = structuredClone(save);
      await new Promise((resolve) => setTimeout(resolve, 5));
      stored = copy;
      writes++;
    },
    loadPlayed: async () => ({}),
    startOver: async () => { stored = undefined; },
  };
  return { storage, writes: () => writes };
}

/** A phone game with private data, to see that a part's data comes back. */
function partsWithData(onStart: (own: OwnData<{ level: number }>) => void, stateVersion = 1): Parts {
  return {
    ...parts,
    phoneGame: { ...parts.phoneGame, stateVersion, newState: () => ({ level: 1 }), start: (_game, own) => onStart(own as OwnData<{ level: number }>) },
  };
}

describe("saving (DAY-7)", () => {
  it("brings back the shared state, private data and files of a part", async () => {
    const { storage } = createMemoryStorage();
    let own!: OwnData<{ level: number }>;
    const changed = partsWithData((data) => { own = data; });
    const first = createGame({ parts: changed });
    const saving = keepSaved(first, storage, () => {});
    first.send({ type: "story/commute-finished" });
    first.advance(25_000);
    own.setState({ level: 7 });
    own.files.write("map.bin", new Uint8Array([1, 2, 3]));
    own.files.write("old.bin", new Uint8Array([9]));
    own.files.remove("old.bin");
    await vi.waitFor(async () => expect((await storage.load() as Save | undefined)?.parts["phone-game"]?.files).toHaveProperty(["map.bin"]));
    await saving.stop();

    const stored = await storage.load();
    expect(canOpen(stored, changed)).toBe(true);
    const second = createGame({ parts: changed, save: stored as Save });
    expect(second.getState()).toEqual(first.getState());
    expect(own.getState()).toEqual({ level: 7 });
    expect(own.files.names()).toEqual(["map.bin"]);
    expect(own.files.read("map.bin")).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("opens a day from before the player had two names", () => {
    const first = createGame({ parts });
    first.send({ type: "story/commute-finished" });
    first.send({ type: "story/signature-created", name: "Alex Rivera", pronouns: THEY });
    const save = first.toSave();
    const { fullName: _, ...player } = save.state.player;
    const older = { ...save, state: { ...save.state, player } };
    expect(canOpen(older, parts)).toBe(true);
    expect(createGame({ parts, save: older as Save }).getState()).toEqual(first.getState());
  });

  it("opens a day from before a coffee did anything", () => {
    const first = createGame({ parts });
    first.send({ type: "story/commute-finished" });
    const save = first.toSave();
    const { coffee: _, ...player } = save.state.player;
    const older = { ...save, state: { ...save.state, player } };
    expect(canOpen(older, parts)).toBe(true);
    expect(createGame({ parts, save: older as Save }).getState()).toEqual(first.getState());
  });

  it("opens a day from before there was music, and the new part starts from the beginning", () => {
    const first = createGame({ parts });
    first.send({ type: "story/commute-finished" });
    const save = first.toSave();
    const { music: _, ...others } = save.parts;
    const older = { ...save, parts: others };
    expect(canOpen(older, parts)).toBe(true);
    const game = createGame({ parts, save: older });
    expect(game.getState()).toEqual(first.getState());
    expect(game.ownData("music").getState()).toMatchObject({ playing: false, at: 0 });
  });

  it("opens a day from before there were tickets to choose from, with the three that it had", () => {
    const first = createGame({ parts });
    const save = first.toSave();
    const { today: _, missions: { "mission-1": one, "mission-2": two, "mission-3": three }, ...rest } = save.state;
    const older = { ...save, state: { ...rest, missions: { "mission-1": { ...one, status: "closed" }, "mission-2": two, "mission-3": three } } };
    expect(canOpen(older, parts)).toBe(true);
    const { today, missions } = createGame({ parts, save: older as unknown as Save }).getState();
    expect(today).toEqual(["mission-1", "mission-2", "mission-3"]);
    expect(missions["mission-1"].status).toBe("closed");
    expect(missions["mission-6"].status).toBe("waiting");
    expect(missions["mission-7"].status).toBe("waiting"); // Newer than every day that was saved before it.
  });

  it("never holds the moment between an event and the events that follow from it", async () => {
    const stored: number[] = [];
    const game = createGame({ parts });
    const saving = keepSaved(game, {
      load: async () => undefined,
      store: async (save) => void stored.push(save.state.people.opinion),
      loadPlayed: async () => ({}),
      startOver: async () => {},
    }, () => {});
    game.listen((event) => {
      if (event.type === "story/commute-finished") {
        game.send({ type: "opinion/changed", by: 5, reason: "on time" });
      }
    });
    game.send({ type: "story/commute-finished" });
    await vi.waitFor(() => expect(stored).not.toEqual([]));
    await saving.stop();
    expect(stored).toEqual([55]);
  });

  it("writes many quick changes together, and the last one is in the save", async () => {
    const { storage, writes } = createMemoryStorage();
    const game = createGame({ parts });
    const saving = keepSaved(game, storage, () => {});
    for (let count = 0; count < 50; count++) {
      game.send({ type: "opinion/changed", by: 1, reason: "test" });
    }
    await vi.waitFor(async () => expect((await storage.load() as Save | undefined)?.state.people.opinion).toBe(100));
    await saving.stop();
    expect(writes()).toBeLessThanOrEqual(2);
  });

  it("reports when saving stops working and when it works again", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    let broken = true;
    const { storage } = createMemoryStorage();
    const results: boolean[] = [];
    const game = createGame({ parts });
    const saving = keepSaved(game, { ...storage, store: async (save) => {
      if (broken) {
        throw new Error("The disk is full.");
      }
      await storage.store(save);
    } }, (worked) => results.push(worked));
    saving.saveNow();
    await vi.waitFor(() => expect(results).toEqual([false]));
    broken = false;
    saving.saveNow();
    await vi.waitFor(() => expect(results).toEqual([false, true]));
    warning.mockRestore();
  });

  it("does not open a save from another version of the game or of one part", () => {
    const save = structuredClone(createGame({ parts }).toSave());
    expect(canOpen(save, parts)).toBe(true);
    expect(canOpen({ ...save, format: 0 }, parts)).toBe(false);
    expect(canOpen(save, partsWithData(() => {}, 2))).toBe(false);
    expect(canOpen("nonsense", parts)).toBe(false);
  });
});
