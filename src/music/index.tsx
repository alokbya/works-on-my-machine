import type { MusicPart } from "../shared/parts.ts";
import { listenToMediaKeys } from "./media-keys.ts";
import { MusicPlayer } from "./MusicPlayer.tsx";
import { createPlayer, type MusicState, newMusicState } from "./player.ts";
import { Tray } from "./Tray.tsx";
import { players } from "./use-player.ts";

export const music: MusicPart<MusicState> = {
  id: "music",
  stateVersion: 1,
  newState: newMusicState,
  start(game, own) {
    const hasSound = typeof Audio !== "undefined";
    const player = createPlayer(game, own, hasSound ? new Audio() : null);
    players.set(game, player);
    if (hasSound) {
      listenToMediaKeys(player, own);
    }
  },
  Player: MusicPlayer,
  Tray,
};
