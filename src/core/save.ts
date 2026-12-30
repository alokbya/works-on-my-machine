// What a saved game holds, and how it stays up to date (DAY-7). The save never leaves the player's browser.

import { newDesk, cosmetics } from "../shared/desk.ts";
import type { Played } from "./todays-missions.ts";
import { PART_IDS, type PartId, type Parts } from "../shared/parts.ts";
import { FIRST_MISSIONS, MISSION_IDS } from "../shared/missions.ts";
import { type GameState, NEW_MISSION, NO_COFFEE } from "../shared/state.ts";

/** Raise this when the shape of GameState or Save changes. Older versions need a migration in prepareDay. */
export const SAVE_FORMAT = 2;

export interface PartSave {
  readonly version: number;
  readonly state: unknown;
  readonly files: Readonly<Record<string, Uint8Array>>;
}

export interface Save {
  readonly format: number;
  readonly state: GameState;
  /** A day from an earlier version does not have every part. */
  readonly parts: Readonly<Partial<Record<PartId, PartSave>>>;
}

export interface SaveStorage {
  /** Whatever was stored last, or undefined. */
  load(): Promise<unknown>;
  store(save: Save): Promise<void>;
  /** Which tickets the player has had on earlier days. Stays when a new day starts. */
  loadPlayed(): Promise<Played>;
  /** Forgets the day, and remembers its tickets. */
  startOver(played: Played): Promise<void>;
}

function completeState(state: GameState | undefined) {
  const desk = state?.desk;
  return !!(state?.clock && state.player && state.missions && state.story && desk?.look &&
    desk.decor && desk.pins && desk.drafts && Array.isArray(desk.jobs));
}

/** Whether this version of the game can open the save. */
export function canOpen(stored: unknown, parts: Parts): stored is Save {
  const save = stored as Partial<Save> | null;
  if (save?.format !== SAVE_FORMAT || !completeState(save.state) || !save.parts) {
    return false;
  }
  const versions = new Map(Object.values(parts).map((part) => [part.id, part.stateVersion]));
  // A part that is newer than the day starts from the beginning, as on a new day.
  return PART_IDS.every((id) => {
    const entry = save.parts?.[id];
    return entry === undefined || entry?.version === versions.get(id) && !!entry?.files && "state" in entry;
  });
}

/** Fills in what a day from an earlier version does not have yet, so that the player can go on with it. */
export function upToDate(state: GameState): GameState {
  const { player, missions, today } = state;
  return {
    ...state,
    desk: state.desk ? { ...state.desk, ...cosmetics(state.desk) } : newDesk(),
    player: { ...player, fullName: player.fullName ?? player.name, coffee: player.coffee ?? NO_COFFEE },
    today: today ?? FIRST_MISSIONS,
    missions: Object.fromEntries(MISSION_IDS.map((id) => [id, missions[id] ?? NEW_MISSION])) as GameState["missions"],
  };
}

/** Format 1 predates the desk. Upgrade private parts through their own contracts. Refuse unrelated or newer builds. */
export function prepareDay(raw: unknown, parts: Parts): Save | undefined {
  if (canOpen(raw, parts)) return raw;
  const format = (raw as Partial<Save> | null)?.format;
  if (format !== 1 && format !== SAVE_FORMAT) return undefined;
  const old = structuredClone(raw) as Save;
  if (!old.parts || !old.state?.clock || !old.state.player || !old.state.missions || !old.state.story) return undefined;
  if (format === SAVE_FORMAT && !completeState(old.state)) return undefined;
  const privateSaves = { ...old.parts };
  for (const part of Object.values(parts) as import("../shared/parts.ts").Part[]) {
    const entry = privateSaves[part.id];
    if (entry === undefined) continue;
    if (!entry || !entry.files || !("state" in entry)) return undefined;
    if (entry.version === part.stateVersion) continue;
    const upgraded = part.upgrade?.(entry.version, entry.state);
    if (upgraded === undefined) return undefined;
    privateSaves[part.id] = { ...entry, version: part.stateVersion, state: upgraded };
  }
  const candidate = { ...old, parts: privateSaves, format: SAVE_FORMAT,
    state: upToDate(format===1 ? { ...old.state, desk: newDesk() } : old.state) };
  return canOpen(candidate, parts) ? candidate : undefined;
}

interface Changing {
  toSave(): Save;
  onChangeToSave(listener: () => void): void;
}

/**
 * Stores the game after every change. While one save is being written, further changes wait and are written together.
 * `onResult` hears when saving stops working and when it works again, so the player can be told.
 */
export function keepSaved(game: Changing, storage: SaveStorage, onResult: (worked: boolean) => void) {
  let needed = false;
  let current: Promise<void> | undefined;
  let stopped = false;
  let worked = true;

  function report(result: boolean): void {
    if (result !== worked) {
      worked = result;
      onResult(result);
    }
  }

  async function write(): Promise<void> {
    try {
      await storage.store(game.toSave());
      report(true);
    } catch (error) {
      console.warn("The game could not be saved.", error);
      report(false);
    }
  }

  async function writeUntilUpToDate(): Promise<void> {
    // One event often causes more events. Let them all happen first, so that no save shows the moment in between.
    await Promise.resolve();
    while (needed && !stopped) {
      needed = false;
      await write();
    }
    current = undefined;
  }

  function save(): void {
    needed = true;
    current ??= writeUntilUpToDate();
  }

  game.onChangeToSave(save);
  return {
    /** Saves at once, without waiting for a save that is being written. For a page that is about to close. */
    saveNow(): void {
      if (!stopped) {
        void write();
      }
    },
    /** Ends saving, after the save that is being written now. */
    async stop(): Promise<void> {
      stopped = true;
      await current;
    },
  };
}
