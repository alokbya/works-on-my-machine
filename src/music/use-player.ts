import { useSyncExternalStore } from "react";
import { useGame, useGameState, useOwnData } from "../shared/hooks.ts";
import type { Game } from "../shared/parts.ts";
import { canPlay, type MusicState, type Player } from "./player.ts";
import { findSong, type Song } from "./songs.ts";

/** One for each running game. */
export const players = new WeakMap<Game, Player>();

export interface Music {
  readonly player: Player;
  readonly state: MusicState;
  readonly song: Song;
  /** False while the headphones lie on the desk and the player is somewhere else. */
  readonly canPlay: boolean;
}

export function useMusic(): Music {
  const player = players.get(useGame())!;
  const [state] = useOwnData<MusicState>("music");
  return { player, state, song: findSong(state.song), canPlay: useGameState(canPlay) };
}

/** Whole seconds of the song that are over. A component that calls this is drawn once per second. */
export const useSeconds = (player: Player): number => useSyncExternalStore(player.subscribe, player.seconds);
