import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGame, type RunningGame } from "../core/game.ts";
import type { Save } from "../core/save.ts";
import type { GameEvent } from "../shared/events.ts";
import type { OwnData, Parts } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import { createPlayer, type MusicState, newMusicState, type Player, type Speaker } from "./player.ts";
import { SONGS, volumeFor } from "./songs.ts";

const [first, second, third] = SONGS.map(({ id }) => id) as [string, string, string];
const last = SONGS.at(-1)!.id;

/** Does what the browser's audio element does, without a sound. */
class FakeSpeaker implements Speaker {
  volume = 1;
  paused = true;
  ended = false;
  #src = "";
  #time = 0;
  /** What plays, and where each time it started from. */
  readonly starts: string[] = [];
  readonly #listeners = new Map<string, () => void>();

  get src(): string { return this.#src; }
  /** Another file stops the one before it, and starts at the beginning. */
  set src(file: string) {
    this.#src = file;
    this.#time = 0;
    this.paused = true;
  }
  get currentTime(): number { return this.#time; }
  set currentTime(time: number) { this.#time = time; }
  addEventListener(type: string, listener: unknown): void { this.#listeners.set(type, listener as () => void); }
  async play(): Promise<void> {
    this.paused = false;
    this.ended = false;
    this.starts.push(`${this.src.replace(/^.*\/|\.m4a.*$/g, "")} ${Math.floor(this.#time)}`);
  }
  pause(): void { this.paused = true; }

  tell(type: "timeupdate" | "ended" | "error" | "pause"): void { this.#listeners.get(type)?.(); }
  playTo(time: number): void { this.#time = time; this.tell("timeupdate"); }
  reachEnd(): void { this.paused = this.ended = true; this.tell("pause"); this.tell("ended"); }
}

let speaker: FakeSpeaker;
let player: Player;
let own: OwnData<MusicState>;

function open(save?: Save): RunningGame {
  speaker = new FakeSpeaker();
  const part = (id: string, more: object = {}) => ({ id, stateVersion: 1, newState: () => null, createServices: () => ({}), ...more });
  const parts = {
    story: part("story"), computer: part("computer"), developerTools: part("developer-tools"), reactPreview: part("react-preview"),
    office: part("office"), peopleAndTime: part("people-and-time"), inventedWeb: part("invented-web"), phoneGame: part("phone-game"),
    music: part("music", {
      newState: () => ({ ...newMusicState(), song: first }),
      start(game: RunningGame, data: OwnData<MusicState>) {
        own = data;
        player = createPlayer(game, data, speaker);
      },
    }),
  } as unknown as Parts;
  return createGame({ parts, ...save && { save } });
}

let game: RunningGame;
const send = (...events: GameEvent[]) => events.forEach((event) => expect(game.send(event), event.type).toBe(true));

beforeEach(() => {
  game = open();
  send(
    { type: "story/commute-finished" },
    { type: "story/signature-created", name: "Alex", pronouns: THEY },
    { type: "story/introduction-chosen", introduction: "modest" },
    { type: "player/moved-to", place: "desk" },
  );
});

describe("the headphones (OFF-9)", () => {
  it("go on with the first play, and nothing plays or loads before", () => {
    expect([speaker.src, speaker.starts, game.getState().player.headphones]).toEqual(["", [], undefined]);
    player.play();
    expect(game.getState().player.headphones).toBe(true);
    expect(speaker.starts).toEqual([`${first} 0`]);
    expect(speaker.volume).toBe(volumeFor(SONGS[0]!, own.getState().volume));
  });

  it("alone play nothing", () => {
    send({ type: "headphones/put-on" });
    expect(speaker.starts).toEqual([]);
  });

  it("take the music along, whatever the computer does, and stay on the desk when they are not on", () => {
    send({ type: "player/moved-to", place: "window-loop" });
    player.play();
    expect([own.getState().playing, speaker.starts]).toEqual([false, []]);
    send({ type: "player/moved-to", place: "desk" });
    player.play();
    send({ type: "power/off" }, { type: "player/moved-to", place: "coffee-machine" });
    expect(speaker.paused).toBe(false);
  });

  it("stop the music when the player takes them off, and it goes on from there with the next play", () => {
    player.play();
    speaker.playTo(42.5);
    send({ type: "headphones/taken-off" });
    expect([speaker.paused, own.getState().playing, own.getState().at]).toEqual([true, false, 42.5]);
    player.play();
    expect(speaker.starts).toEqual([`${first} 0`, `${first} 42`]);
  });
});

describe("what is more important than music", () => {
  const isQuietDuring = (before: () => void, after: () => void) => {
    player.play();
    speaker.playTo(20);
    before();
    expect([speaker.paused, own.getState().playing]).toEqual([true, true]);
    after();
    expect([speaker.paused, speaker.starts.at(-1)]).toEqual([false, `${first} 20`]);
  };

  it("is a pause", () => isQuietDuring(() => send({ type: "clock/paused" }), () => send({ type: "clock/resumed" })));

  it("is someone at the desk", () => isQuietDuring(
    () => send({ type: "visit/started", person: "diane", arrivesAt: 541 }, { type: "visit/arrived", person: "diane" }),
    () => send({ type: "visit/ended", person: "diane" }),
  ));

  it("is a talk anywhere else", () => isQuietDuring(() => send({ type: "talk/started" }), () => send({ type: "talk/ended" })));

  it("is not someone who waits at the empty desk", () => {
    player.play();
    send({ type: "player/moved-to", place: "walking" }, { type: "visit/started", person: "diane", arrivesAt: 541 }, { type: "visit/arrived", person: "diane" });
    expect(speaker.paused).toBe(false);
  });

  it("is going home: the headphones stay in the office", () => {
    player.play();
    game.advance(8 * 60 * REAL_MS_PER_STORY_MINUTE);
    expect([game.getState().story.stage, speaker.paused]).toEqual(["five-pm", false]);
    send({ type: "story/left-office" });
    expect([speaker.paused, own.getState().playing, game.getState().player.headphones]).toEqual([true, false, false]);
  });
});

describe("the list of songs", () => {
  it("goes on by itself, and begins again after the last one", () => {
    player.choose(last);
    speaker.reachEnd();
    speaker.reachEnd();
    expect(speaker.starts).toEqual([`${last} 0`, `${first} 0`, `${second} 0`]);
  });

  it("goes back to the start of a song first, and then to the song before it", () => {
    player.choose(second);
    speaker.playTo(30);
    player.skip(-1);
    expect([own.getState().song, speaker.currentTime]).toEqual([second, 0]);
    player.skip(-1);
    expect(speaker.starts.at(-1)).toBe(`${first} 0`);
  });

  it("can move while nothing plays, and loads nothing for that", () => {
    player.skip(1);
    player.skip(1);
    player.seek(50);
    expect([own.getState().song, player.seconds(), speaker.src]).toEqual([third, 50, ""]);
    player.play();
    expect(speaker.starts).toEqual([`${third} 50`]);
  });

  it("tells the slider about every new second, and only then", () => {
    const heard = vi.fn();
    player.play();
    player.subscribe(heard);
    [0.3, 0.6, 1.1, 1.4, 2.2].forEach((time) => speaker.playTo(time));
    expect([heard.mock.calls.length, player.seconds()]).toEqual([2, 2]);
  });
});

it("says so when a song does not load, and tries again with the next play", () => {
  player.play();
  speaker.tell("error");
  expect(own.getState()).toMatchObject({ playing: false, trouble: true });
  player.play();
  expect([own.getState().trouble, speaker.starts]).toEqual([false, [`${first} 0`, `${first} 0`]]);
});

it("notices when something outside of the game stops the sound", () => {
  player.play();
  speaker.playTo(12);
  speaker.pause();
  speaker.tell("pause");
  expect(own.getState()).toMatchObject({ playing: false, at: 12 });
});

it("is quiet after a reload, and goes on from the last minute with play", () => {
  player.play();
  speaker.playTo(33);
  game.advance(REAL_MS_PER_STORY_MINUTE);
  const save = structuredClone(game.toSave());
  game = open(save);
  game.advance(REAL_MS_PER_STORY_MINUTE);
  expect([own.getState().playing, own.getState().at, game.getState().player.headphones, speaker.starts]).toEqual([false, 33, true, []]);
  player.play();
  expect(speaker.starts).toEqual([`${first} 33`]);
});
