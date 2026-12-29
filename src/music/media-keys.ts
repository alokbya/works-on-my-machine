// The keys for play, pause and the next song that some keyboards have. Without this, the browser would stop the sound by
// itself, and the player on the screen would not know about it.

import type { OwnData } from "../shared/parts.ts";
import type { MusicState, Player } from "./player.ts";
import { findSong } from "./songs.ts";

export function listenToMediaKeys(player: Player, own: OwnData<MusicState>): void {
  const { mediaSession } = navigator;
  if (!mediaSession) {
    return;
  }
  mediaSession.setActionHandler("play", player.play);
  mediaSession.setActionHandler("pause", player.pause);
  mediaSession.setActionHandler("nexttrack", () => player.skip(1));
  mediaSession.setActionHandler("previoustrack", () => player.skip(-1));
  let shown: string | null = null;
  own.subscribe(() => {
    const { song, playing } = own.getState();
    if (playing && song !== shown) {
      shown = song;
      const { title, musician } = findSong(song);
      mediaSession.metadata = new MediaMetadata({ title, artist: musician });
    }
  });
}
