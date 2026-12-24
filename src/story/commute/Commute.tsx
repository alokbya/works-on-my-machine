// The way to work (DAY-1): four short scenes that play by themselves while the C# compiler loads (DAY-2).

import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import { useGame, useGameState, useOwnData } from "../../shared/hooks.ts";
import { belongsToControl, isGoOnKey, useKeys } from "../keys.ts";
import type { StoryState } from "../state.ts";
import { BikeRack } from "./BikeRack.tsx";
import styles from "./Commute.module.css";
import { BETWEEN_FLOORS, Elevator } from "./Elevator.tsx";
import { Entrance } from "./Entrance.tsx";
import { steady } from "./motion.ts";
import { Ride } from "./Ride.tsx";

interface SceneInfo {
  readonly name: string;
  readonly seconds: number;
  /** What the narrator says, and from which second on. */
  readonly captions: readonly (readonly [from: number, text: string])[];
  readonly draw: (time: number, waited: number) => ReactNode;
}

const SCENES: readonly SceneInfo[] = [
  {
    name: "The bike ride",
    seconds: 10,
    captions: [
      [0.6, "Tuesday 17 November 2015, 8:31 am."],
      [4.6, "The wind is from the front. It will also be from the front on the way home."],
    ],
    draw: (time) => <Ride time={time} />,
  },
  {
    name: "The bike rack",
    seconds: 7.8,
    captions: [[0.5, "Someone has the good spot."], [3.2, "You own two locks. Together they cost more than the bike."]],
    draw: (time) => <BikeRack time={time} />,
  },
  {
    name: "The front door",
    seconds: 8,
    captions: [[0.4, "Work."], [3.2, "The door says PULL. It also said PULL on every day of your training."]],
    draw: (time) => <Entrance time={time} />,
  },
  {
    name: "The elevator",
    seconds: 9.5,
    captions: [[0.8, "Training is over. You know the team, the coffee and the fire drill."], [4.4, "Today you write code."]],
    draw: (time, waited) => <Elevator time={time} waited={waited} />,
  },
];

const STARTS = SCENES.map((_, index) => SCENES.slice(0, index).reduce((sum, { seconds }) => sum + seconds, 0));
const TOTAL = STARTS.at(-1)! + SCENES.at(-1)!.seconds;
/** The last moment that does not need the compiler. */
const HOLD_AT = STARTS.at(-1)! + BETWEEN_FLOORS;

/** The place in the scenes is saved this often. */
const SAVE_EVERY_MS = 1000;
/** A slow frame moves the scene this far at most, so that nobody misses a scene while the browser is busy. */
const LONGEST_FRAME_MS = 250;

type Loading = "loading" | "ready" | "failed";

/** DAY-1, DAY-2: waits for the compiler, and can try again after a download that failed. */
function useCompiler(): readonly [Loading, retry: () => void] {
  const game = useGame();
  const [loading, setLoading] = useState<Loading>("loading");
  const [attempt, setAttempt] = useState(1);
  useEffect(() => {
    let isCurrent = true;
    const finish = (result: Loading) => isCurrent && setLoading(result);
    setLoading("loading");
    game.services.csharp.start().then(() => finish("ready"), (error: unknown) => {
      console.warn("The C# compiler did not load.", error);
      finish("failed");
    });
    return () => {
      isCurrent = false;
    };
  }, [game, attempt]);
  return [loading, () => setAttempt((count) => count + 1)];
}

export function Commute() {
  const game = useGame();
  const [{ commuteMs }, own] = useOwnData<StoryState>("story");
  const paused = useGameState((state) => state.clock.paused);
  const [compiler, retry] = useCompiler();
  const [goesOn, setGoesOn] = useState(false);
  const now = useRef({ time: commuteMs / 1000, waited: 0 });
  const [{ time, waited }, setShown] = useState(now.current);
  const view = useRef<HTMLDivElement>(null);
  const canPass = compiler === "ready" || goesOn;

  const save = useEffectEvent(() => own.setState({ ...own.getState(), commuteMs: Math.round(now.current.time * 1000) }));
  /** Moves the scene on. Returns false when the commute is over. */
  const move = useEffectEvent((elapsedMs: number): boolean => {
    const before = now.current;
    const next = Math.min(before.time + Math.min(elapsedMs, LONGEST_FRAME_MS) / 1000, canPass || before.time > HOLD_AT + 0.01 ? TOTAL : HOLD_AT);
    now.current = { time: next, waited: next === before.time ? before.waited + elapsedMs / 1000 : 0 };
    setShown(now.current);
    if (Math.floor(next * 1000 / SAVE_EVERY_MS) !== Math.floor(before.time * 1000 / SAVE_EVERY_MS)) {
      save();
    }
    if (next >= TOTAL) {
      finish();
    }
    return next < TOTAL;
  });

  useEffect(() => {
    if (paused) {
      save();
      return;
    }
    let last = performance.now();
    let frame = requestAnimationFrame(function draw(at) {
      const goOn = move(Math.max(at - last, 0));
      last = at;
      if (goOn) {
        frame = requestAnimationFrame(draw);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [paused]);

  function finish(): void {
    game.send({ type: "story/commute-finished" });
  }

  useKeys((event) => {
    const isOurs = !belongsToControl(event) || view.current?.contains(event.target as Node);
    if (compiler === "ready" && isOurs && isGoOnKey(event) && !event.repeat) {
      finish();
      return true;
    }
    return false;
  });

  const index = STARTS.findLastIndex((start) => time >= start);
  const scene = SCENES[index]!;
  const inScene = time - STARTS[index]!;
  const caption = scene.captions.findLast(([from]) => inScene >= from)?.[1];
  const isWaiting = time === HOLD_AT && !canPass;
  const fade = Math.max(1 - steady(inScene, 0, 0.35), index < SCENES.length - 1 ? steady(inScene, scene.seconds - 0.3, scene.seconds) : 0);
  return (
    <div ref={view} className={styles.view}>
      {scene.draw(Math.min(inScene, scene.seconds), waited)}
      <div className={styles.fade} style={{ opacity: fade }} />
      {index === 0 && (
        <div className={styles.title} style={{ opacity: steady(inScene, 0.5, 1.1) * (1 - steady(inScene, 6.6, 7.4)) }}>
          <h1>Works on My Machine</h1>
          <p>One day as a junior developer, before anything wrote the code for you</p>
        </div>
      )}
      <p className={styles.caption} aria-live="polite">{caption && <span key={caption}>{caption}</span>}</p>

      <div className={styles.status}>
        {compiler === "loading" && !isWaiting && <p role="status"><i className={styles.spinner} data-still={paused} /> Loading the C# compiler…</p>}
        {compiler === "ready" && <button type="button" onClick={finish}>Skip to your desk <kbd>Space</kbd></button>}
        {compiler === "failed" && !isWaiting && (
          <p role="alert">The C# compiler did not load. <button type="button" onClick={retry}>Try again</button></p>
        )}
      </div>

      {isWaiting && (
        <section className={styles.waiting} aria-label="Waiting for the compiler">
          <h2>{compiler === "failed" ? "The C# compiler did not load" : "Between floors"}</h2>
          <p>
            {compiler === "failed"
              ? "The game compiles real C#, and the download of its compiler has failed. Check your connection and try again."
              : `The game is still loading its C# compiler (${Math.floor(waited)} seconds in this elevator so far). You need it for your first ticket, but not for your email signature or standup.`}
          </p>
          {compiler === "failed" && <button type="button" onClick={retry}>Try again</button>}
          <button type="button" onClick={() => setGoesOn(true)}>{compiler === "failed" ? "Go to your desk without it" : "Go to your desk while it loads"}</button>
        </section>
      )}

      <ol className={styles.steps} aria-label="Scenes">
        {SCENES.map(({ name, seconds }, step) => (
          <li key={name} aria-label={name} aria-current={step === index ? "step" : undefined}>
            <i style={{ width: `${100 * steady(time, STARTS[step]!, STARTS[step]! + seconds)}%` }} />
          </li>
        ))}
      </ol>
    </div>
  );
}
