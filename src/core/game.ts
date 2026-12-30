// Holds the running game: the shared state, each part's private data, the events and the clock.
// Nothing in this file needs a browser, so the tests can play through a whole day.

import type { DeskState } from "../shared/desk.ts";
import type { Services } from "../shared/computer.ts";
import type { CoworkerRequest } from "../shared/coworker-requests.ts";
import type { GameEvent } from "../shared/events.ts";
import type { Mission } from "../shared/formats/mission.ts";
import type { MissionId } from "../shared/missions.ts";
import type { Game, OwnData, Part, PartId, Parts } from "../shared/parts.ts";
import { type GameState, newGameState } from "../shared/state.ts";
import { STAGES } from "../shared/story.ts";
import { COFFEE_PACE, LATEST, REAL_MS_PER_STORY_MINUTE, type StoryMinutes, WORKDAY_END } from "../shared/time.ts";
import { applyEvent } from "./rules.ts";
import { type PartSave, type Save, SAVE_FORMAT, upToDate } from "./save.ts";

export interface RunningGame extends Game {
  /** Moves the clock forward by some real time. Does nothing while the game is paused. */
  advance(realMs: number): void;
  ownData(id: PartId): OwnData<unknown>;
  toSave(): Save;
  /** Calls back after every change that a save should hold. */
  onChangeToSave(listener: () => void): void;
}

/** A list of callbacks. A callback that throws is reported and does not stop the others. */
function createCallbacks<Value>() {
  const callbacks = new Set<(value: Value) => void>();
  return {
    add(callback: (value: Value) => void): () => void {
      callbacks.add(callback);
      return () => callbacks.delete(callback);
    },
    call(value: Value): void {
      for (const callback of [...callbacks]) {
        try {
          callback(value);
        } catch (error) {
          console.error("A part of the game failed.", error);
        }
      }
    },
  };
}

/** Where the clock is after some real time. It runs slower until the coffee stops helping, also in the middle of a step. */
function clockAfter({ clock, player }: GameState, realMs: number): StoryMinutes {
  const normal = realMs / REAL_MS_PER_STORY_MINUTE;
  const slow = Math.max(0, player.coffee.helpsUntil - clock.minutes);
  return clock.minutes + Math.min(normal * COFFEE_PACE, slow) + Math.max(0, normal - slow / COFFEE_PACE);
}

interface Options {
  readonly parts: Parts;
  readonly missions?: Partial<Record<MissionId, Mission>>;
  /** The tickets of a new game. A saved game has its own. */
  readonly today?: readonly MissionId[];
  /** When the computer of a new game crashes at the earliest (PC-6). Left out: it does not. */
  readonly crashAt?: StoryMinutes | undefined;
  /** PC-14: all that are written, and the ones that open on a new day. A saved game has its own. */
  readonly coworkerRequests?: Readonly<Record<string, CoworkerRequest>>;
  readonly toReview?: readonly string[] | undefined;
  /** Left out: a new game. */
  readonly save?: Save;
  readonly desk?: DeskState;
}

export function createGame({ parts, missions = {}, today, crashAt, coworkerRequests = {}, toReview, save, desk }: Options): RunningGame {
  const partList: readonly Part[] = Object.values(parts);
  let state: GameState = save ? upToDate(save.state) : newGameState(today, crashAt, toReview);
  if (!save && desk) state = { ...state, desk };
  const stateChanges = createCallbacks<void>();
  const events = createCallbacks<GameEvent>();
  const changesToSave = createCallbacks<void>();

  // A listener may send events too. They wait here until everyone has heard the current one.
  const waiting: GameEvent[] = [];
  let sending = false;

  function setState(next: GameState): void {
    if (next !== state) {
      state = next;
      stateChanges.call();
    }
  }

  function apply(event: GameEvent): boolean {
    const next = applyEvent(state, event);
    if (!next) {
      console.warn(`Dropped "${event.type}": not possible during "${state.story.stage}" right now.`);
      return false;
    }
    const newStage = next.story.stage !== state.story.stage;
    setState(next);
    events.call(event);
    if (newStage) {
      waiting.unshift({ type: "story/stage-entered", stage: next.story.stage });
    }
    changesToSave.call();
    return true;
  }

  function applyWaiting(): void {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      apply(next);
    }
  }

  function send(event: GameEvent): boolean {
    if (sending) {
      // The answer has to count the events that are still waiting, because they come first.
      const ahead = waiting.reduce((next, earlier) => applyEvent(next, earlier) ?? next, state);
      waiting.push(event);
      return applyEvent(ahead, event) !== null;
    }
    sending = true;
    try {
      const accepted = apply(event);
      applyWaiting();
      return accepted;
    } finally {
      sending = false;
    }
  }

  function advance(realMs: number): void {
    const { stage } = state.story;
    if (state.clock.paused || (stage === "signature" && state.desk.passDraft) || !STAGES[stage].clockRuns) {
      return;
    }
    const before = state.clock.minutes;
    // Rounded, because thousands of small steps would otherwise add up to a visible error.
    const after = Math.min(Math.round(clockAfter(state, realMs) * 1e6) / 1e6, stage === "late" ? LATEST : WORKDAY_END);
    if (after > before) {
      setState({ ...state, clock: { ...state.clock, minutes: after } });
    }
    for (let minutes = Math.floor(before) + 1; minutes <= after; minutes++) {
      send({ type: "clock/minute-passed", minutes });
    }
    if (state.story.stage === "work" && state.clock.minutes >= WORKDAY_END) {
      send({ type: "clock/five-pm-reached" });
    }
  }

  function createOwnData(part: Part): OwnData<unknown> & { toSave(): PartSave } {
    const saved = save?.parts[part.id];
    let ownState = saved ? saved.state : part.newState();
    const files = new Map(Object.entries(saved?.files ?? {}));
    const changes = createCallbacks<void>();
    return {
      getState: () => ownState,
      setState(next) {
        ownState = next;
        changes.call();
        changesToSave.call();
      },
      subscribe: changes.add,
      files: {
        names: () => [...files.keys()],
        read: (name) => files.get(name),
        write(name, bytes) {
          files.set(name, bytes);
          changesToSave.call();
        },
        remove(name) {
          files.delete(name);
          changesToSave.call();
        },
      },
      toSave: () => ({ version: part.stateVersion, state: ownState, files: Object.fromEntries(files) }),
    };
  }

  const ownData = Object.fromEntries(partList.map((part) => [part.id, createOwnData(part)])) as
    Record<PartId, ReturnType<typeof createOwnData>>;

  // The services exist before any part starts, so a part can use them from its first line.
  let services: Services | undefined;
  const game: RunningGame = {
    getState: () => state,
    subscribe: stateChanges.add,
    send,
    listen: events.add,
    get services() {
      if (!services) {
        throw new Error("Services can be used from start() on, not from createServices().");
      }
      return services;
    },
    missions: Object.fromEntries(state.today.filter((id) => missions[id]).map((id) => [id, missions[id]!])),
    coworkerRequests: Object.fromEntries((state.coworkerRequests ?? []).filter(({ id }) => coworkerRequests[id]).map(({ id }) => [id, coworkerRequests[id]!])),
    advance,
    ownData: (id) => ownData[id],
    toSave: () => ({
      format: SAVE_FORMAT,
      state,
      parts: Object.fromEntries(partList.map(({ id }) => [id, ownData[id].toSave()])) as Save["parts"],
    }),
    onChangeToSave: changesToSave.add,
  };

  services = {
    ...parts.developerTools.createServices(game, ownData["developer-tools"]),
    ...parts.reactPreview.createServices(game, ownData["react-preview"]),
  };
  // Events that a part sends from start() wait until every part listens.
  sending = true;
  for (const part of partList) {
    try {
      part.start?.(game, ownData[part.id]);
    } catch (error) {
      console.error(`The part "${part.id}" did not start.`, error);
    }
  }
  applyWaiting();
  sending = false;
  return game;
}
