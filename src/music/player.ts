// What plays, and the sound itself (OFF-9). The phone, the window and the button next to the clock only show this and call
// it, so all three always agree.
//
// The sound comes from the headphones, and they are connected to the phone. So the music goes with the player, and it does
// not care what the bank's computer is doing.

import type { Game, OwnData } from "../shared/parts.ts";
import type { GameState } from "../shared/state.ts";
import { STAGES } from "../shared/story.ts";
import { findSong, songAfter, SONGS, volumeFor } from "./songs.ts";

/** Saved with the day. */
export interface MusicState {
  readonly song: string;
  /** How much of the song is over, in seconds. While it plays, `Player.seconds` is newer. */
  readonly at: number;
  /** The player pressed play. Whether anything is heard also depends on `canHear`. */
  readonly playing: boolean;
  /** Where the slider is, from 0 to 1. */
  readonly volume: number;
  /** The browser could not load the song. */
  readonly trouble?: boolean;
}

/** Every day begins with another song, because most days are shorter than the list. */
export const newMusicState = (): MusicState => ({
  song: SONGS[Math.floor(Math.random() * SONGS.length)]!.id,
  at: 0,
  playing: false,
  volume: 0.8,
});

/** The headphones are on, or within reach. */
export const canPlay = ({ player }: GameState): boolean => player.headphones === true || player.place === "desk";

/** Nobody listens to music in a standup, or while someone talks to them. A pause stops everything. */
export const canHear = ({ clock, people, player, story }: GameState): boolean =>
  player.headphones === true && !clock.paused && !people.talking && !(people.visitor?.arrived && player.place === "desk")
  && (STAGES[story.stage].free || story.stage === "five-pm");

/** In seconds. Later than this, "back" goes to the start of the same song. */
const STILL_NEW = 3;

/** The part of the browser's audio element that this file uses. */
export type Speaker = Pick<HTMLAudioElement, "src" | "currentTime" | "volume" | "paused" | "ended" | "play" | "pause" | "addEventListener">;

export interface Player {
  /** Whole seconds of the song that are over. */
  readonly seconds: () => number;
  readonly subscribe: (onChange: () => void) => () => void;
  /** Puts the headphones on first, if they lie on the desk. Does nothing if they are too far away. */
  play(): void;
  pause(): void;
  toggle(): void;
  /** 1: the next song. -1: the start of this one, or the song before it. */
  skip(by: 1 | -1): void;
  choose(song: string): void;
  seek(seconds: number): void;
  setVolume(volume: number): void;
}

/** `speaker` is null where nothing can be heard, such as in the tests. */
export function createPlayer(game: Game, own: OwnData<MusicState>, speaker: Speaker | null): Player {
  const listeners = new Set<() => void>();
  /** The song that the speaker has, or null. It gets one only when it is about to play, so nothing is loaded in vain. */
  let loaded: string | null = null;
  let seconds = own.getState().at;

  const change = (part: Partial<MusicState>) => own.setState({ ...own.getState(), ...part });
  const isHeard = () => own.getState().playing && canHear(game.getState()) && globalThis.document?.hidden !== true;

  function showSeconds(next: number): void {
    const isNew = Math.floor(next) !== Math.floor(seconds);
    seconds = next;
    if (isNew) {
      listeners.forEach((listener) => listener());
    }
  }

  function rememberSeconds(): void {
    if (own.getState().at !== seconds) {
      change({ at: seconds });
    }
  }

  function onTrouble(): void {
    if (loaded) {
      loaded = null;
      change({ playing: false, trouble: true });
    }
  }

  /** Makes the speaker do what the state says. Runs after every change, so it has to be quick. */
  function follow(): void {
    if (!speaker) {
      return;
    }
    const { song, volume } = own.getState();
    if (!isHeard()) {
      if (!speaker.paused) {
        speaker.pause();
        rememberSeconds();
      }
      return;
    }
    speaker.volume = volumeFor(findSong(song), volume);
    if (loaded !== song) {
      loaded = song;
      speaker.src = findSong(song).file;
      speaker.currentTime = seconds;
    }
    if (speaker.paused) {
      // It fails if the song changes or stops before it could start. That is not a problem, and a real one is an "error".
      speaker.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "NotAllowedError") {
          change({ playing: false });
        }
      });
    }
  }

  function goTo(song: string, at: number, playing: boolean): void {
    if (loaded === song && speaker) {
      speaker.currentTime = at;
    }
    showSeconds(at);
    change({ song, at, playing, trouble: false });
  }

  const player: Player = {
    seconds: () => Math.floor(seconds),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    play() {
      if (game.getState().player.headphones || game.send({ type: "headphones/put-on" })) {
        change({ playing: true, trouble: false });
      }
    },
    pause: () => change({ playing: false, at: seconds }),
    toggle: () => own.getState().playing ? player.pause() : player.play(),
    skip(by) {
      const { song, playing } = own.getState();
      goTo(by === -1 && seconds > STILL_NEW ? song : songAfter(song, by).id, 0, playing);
    },
    choose(song) {
      goTo(song, 0, own.getState().playing);
      player.play();
    },
    seek(to) {
      const { song, playing } = own.getState();
      goTo(song, to, playing);
    },
    setVolume: (volume) => change({ volume }),
  };

  // The browser starts no sound before the first click on a page, and a song out of nowhere would startle the player.
  if (own.getState().playing) {
    change({ playing: false });
  }
  game.listen(({ type }) => {
    if (type === "headphones/taken-off" || type === "story/left-office") {
      player.pause();
    } else if (type === "clock/minute-passed" && isHeard()) {
      rememberSeconds();
    }
  });
  if (speaker) {
    own.subscribe(follow);
    game.subscribe(follow);
    // Before the game's own last save, because this one hears it first.
    globalThis.document?.addEventListener("visibilitychange", follow, true);
    speaker.addEventListener("timeupdate", () => loaded === own.getState().song && !speaker.paused && showSeconds(speaker.currentTime));
    speaker.addEventListener("ended", () => player.skip(1));
    speaker.addEventListener("error", onTrouble);
    // Something outside the page stopped it, such as real headphones that were unplugged.
    speaker.addEventListener("pause", () => speaker.paused && !speaker.ended && isHeard() && player.pause());
  }
  return player;
}
