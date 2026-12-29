// How React components read the game. src/app provides both contexts.

import { createContext, useContext, useSyncExternalStore } from "react";
import type { Disk, DiskContents } from "./disk.ts";
import type { Game, OwnData, PartId, Parts } from "./parts.ts";
import { emptyWork } from "./work.ts";
import type { GameState } from "./state.ts";

export interface GameAccess {
  readonly game: Game;
  readonly parts: Parts;
  ownData(id: PartId): OwnData<unknown>;
}

export const GameContext = createContext<GameAccess | null>(null);

function useAccess(): GameAccess {
  const access = useContext(GameContext);
  if (!access) {
    throw new Error("This component is not inside the game.");
  }
  return access;
}

export function useGame(): Game {
  return useAccess().game;
}

/**
 * Reads one piece of the shared state and draws the component again when that piece changes.
 * The function must return a value from the state as it is, not a new object or list.
 */
export function useGameState<Value>(select: (state: GameState) => Value): Value {
  const { game } = useAccess();
  return useSyncExternalStore(game.subscribe, () => select(game.getState()));
}

/** The components of the other parts. Folders never import each other. */
export function useParts(): Parts {
  return useAccess().parts;
}

/** The player's files (PC-8). Draws the component again when one of them changes. */
export function useDisk(): readonly [DiskContents, Disk] {
  const { disk } = useAccess().game.services;
  return [useSyncExternalStore(disk.subscribe, disk.contents), disk];
}

const noWork = () => emptyWork;
const noWatch = () => () => {};
export function useWork() {
  const feed = useGame().services.repository.work;
  return useSyncExternalStore(feed?.subscribe ?? noWatch, feed?.snapshot ?? noWork);
}

/** The private data of the part that calls this. */
export function useOwnData<State>(id: PartId): readonly [State, OwnData<State>] {
  const own = useAccess().ownData(id) as OwnData<State>;
  return [useSyncExternalStore(own.subscribe, own.getState), own];
}
