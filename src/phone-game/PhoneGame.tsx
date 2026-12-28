// The phone in the player's hands, with Pigeon Commute on it (OFF-6).

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { computerSign } from "../shared/computer-sign.ts";
import { useGameState, useOwnData } from "../shared/hooks.ts";
import type { PhoneGameProps } from "../shared/parts.ts";
import { computerPhase } from "../shared/state.ts";
import { stopName } from "./draw-city.ts";
import { createEffects, createPainter } from "./draw-game.ts";
import { bagValue, type Ending, type Flight } from "./flight.ts";
import { HandsBehind, Thumbs } from "./Hands.tsx";
import { listenToKeys } from "./keys.ts";
import styles from "./PhoneGame.module.css";
import { createSession, type Session } from "./session.ts";

/** A flight that the player interrupted by pausing, by putting the phone away or by closing the page. */
export type PhoneGameState = Flight | null;

const WHAT_HAPPENED: Readonly<Record<Ending, string>> = {
  street: "The pigeon landed in traffic. The traffic did not move.",
  truck: "It was a moving truck. It moved.",
  drone: "One pigeon, delivered to the wrong address.",
  goose: "The goose had right of way. Ask the goose.",
  umbrella: "Somewhere, someone is getting wet.",
};

/** Whether the player went to another tab or window. The pigeon must not fall while nobody can press the button. */
function useAway(): boolean {
  const [away, setAway] = useState(document.hidden);
  useEffect(() => {
    const leave = () => setAway(true);
    const comeBack = () => setAway(document.hidden);
    // A click or a key also proves that the player is here, for a browser that does not report the focus.
    const signs = ["visibilitychange", "focus", "pointerdown", "keydown"] as const;
    window.addEventListener("blur", leave);
    signs.forEach((sign) => window.addEventListener(sign, comeBack, true));
    return () => {
      window.removeEventListener("blur", leave);
      signs.forEach((sign) => window.removeEventListener(sign, comeBack, true));
    };
  }, []);
  return away;
}

const points = (count: number) => (count === 1 ? "point" : "points");

/** What React draws over the picture. It changes far less often than the picture. */
function look(session: Session, restingSeconds: number) {
  const flight = session.flight();
  return {
    screen: session.screen(),
    count: session.count(),
    score: flight.score,
    bag: flight.bag,
    stop: flight.stop,
    ending: flight.ending,
    resting: session.screen() === "flying" && flight.perched && restingSeconds > 1.2,
  };
}
type Look = ReturnType<typeof look>;

const isSame = (one: Look, other: Look) => (Object.keys(one) as (keyof Look)[]).every((key) => one[key] === other[key]);

export function PhoneGame({ paused, bestScore, onFinished, onClose }: PhoneGameProps) {
  const [, own] = useOwnData<PhoneGameState>("phone-game");
  const phone = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const thumb = useRef<SVGGElement>(null);
  const away = useAway();
  const still = paused || away;

  /** The best score before this flight, to know whether the flight beat it. */
  const [bestBefore, setBestBefore] = useState(bestScore);
  const latest = useRef({ onFinished, onClose, bestScore });
  useLayoutEffect(() => {
    latest.current = { onFinished, onClose, bestScore };
  });

  const [{ session, effects }] = useState(() => {
    const effects = createEffects();
    const session = createSession({
      saved: own.getState(),
      newSeed: () => Math.floor(Math.random() * 2 ** 32),
      onStep: effects.see,
      onEnd: ({ score }) => {
        setBestBefore(latest.current.bestScore);
        save();
        latest.current.onFinished(score);
      },
    });
    return { session, effects };
  });
  const [view, setView] = useState(() => look(session, 0));

  function save(): void {
    const flight = session.toSave();
    if (flight !== own.getState()) {
      own.setState(flight);
    }
  }

  function press(): void {
    session.press();
    thumb.current?.animate([{ transform: "translate(-7px, 9px)" }, { transform: "none" }], 140);
  }

  // The picture. While the game stands still, nothing runs here.
  const painter = useRef<ReturnType<typeof createPainter>>(null);
  function paint(): void {
    const flight = session.flight();
    painter.current?.draw({
      flight,
      ahead: session.ahead(),
      effects,
      showHint: latest.current.bestScore === 0 && session.screen() === "flying" && flight.stop === 0 && !flight.ending,
    });
    const next = look(session, effects.time() - effects.landedAt());
    setView((before) => (isSame(before, next) ? before : next));
  }

  useLayoutEffect(() => {
    const element = canvas.current!;
    painter.current = createPainter(element);
    const observer = new ResizeObserver(() => {
      const sharpness = Math.min(2, window.devicePixelRatio);
      painter.current!.resize(element.clientWidth * sharpness, element.clientHeight * sharpness);
      paint();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    session.setStill(still);
    paint();
    if (still) {
      save();
      return;
    }
    let last = performance.now();
    let request = requestAnimationFrame(function draw(now) {
      const passed = Math.max(0, Math.min(100, now - last));
      last = now;
      if (session.count() === 0) {
        effects.pass(passed);
      }
      session.frame(passed);
      paint();
      request = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(request);
  }, [still]);

  // The page is about to close or reload. This runs before the game's own last save, because it listens on the window.
  useEffect(() => {
    const onHidden = () => document.hidden && save();
    window.addEventListener("visibilitychange", onHidden, true);
    return () => {
      window.removeEventListener("visibilitychange", onHidden, true);
      save(); // The phone goes back into the pocket in the middle of a flight.
    };
  }, []);

  // While the game is paused, the keyboard belongs to the "Continue" button.
  useEffect(() => {
    if (paused) {
      return;
    }
    phone.current!.focus({ preventScroll: true });
    return listenToKeys(phone.current!, { onPress: press, onClose: () => latest.current.onClose() });
  }, [paused]);

  const { screen } = view;
  const best = Math.max(bestScore, screen === "result" ? view.score : 0);
  return (
    <div
      className={styles.view}
      data-still={still}
      onPointerDown={(event) => {
        const target = event.target as Element;
        // During a flight, a click next to the phone counts too, because looking for the mouse would be unfair.
        if (event.button === 0 && !target.closest("button") && (screen === "flying" || target.closest(`.${styles.device}`))) {
          press();
        }
      }}
    >
      <div className={styles.phone} ref={phone} tabIndex={-1} role="group" aria-label="Your phone">
        <HandsBehind />
        <div className={styles.device}>
          <span className={styles.speaker} />
          <span className={styles.camera} />
          <span className={styles.homeButton} />
          <div className={styles.screen} data-screen={screen}>
            <canvas ref={canvas} className={styles.picture} />
            {screen === "start" && <Start best={best} />}
            {screen === "flying" && (
              <>
                <p className={styles.score}><b data-testid="pigeon-score">{view.score}</b> {points(view.score)}</p>
                <p className={styles.bag} data-empty={view.bag === 0}>
                  <BagIcon />
                  <span data-testid="pigeon-bag">{view.bag}</span>
                  {view.bag > 0 && <small>worth {bagValue(view.bag)}</small>}
                </p>
                {view.resting && <p className={styles.prompt}>Press to fly on</p>}
              </>
            )}
            {screen === "result" && (
              <Result score={view.score} best={best} isBest={view.score > bestBefore} bag={view.bag} stop={view.stop} ending={view.ending!} />
            )}
            {still && screen === "flying" && <p className={styles.middle}>Paused</p>}
            {!still && view.count > 0 && <p className={styles.middle} key={view.count}>{view.count}</p>}
            <span className={styles.glass} />
          </div>
        </div>
        <Thumbs right={thumb} />
        <button type="button" className={styles.putAway} onClick={onClose}>
          Put the phone away <kbd>Esc</kbd>
        </button>
        <Desk />
      </div>
    </div>
  );
}

/** PC-6: the phone covers the sign that says how the player's computer is doing after a crash. */
function Desk() {
  const computer = useGameState(computerSign);
  const isReady = useGameState((state) => computerPhase(state) === "ready");
  return computer && <p className={styles.desk} data-ready={isReady} role="status">Your desk: {computer}</p>;
}

function BagIcon() {
  return (
    <svg viewBox="0 0 20 22" role="img" aria-label="Crumbs in the bag">
      <path d="M3 5 L5 2.5 L7.5 5 L10 2.5 L12.5 5 L15 2.5 L17 5 L18 20 H2 Z" fill="#d8a56a" stroke="#2b2140" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function Start({ best }: { readonly best: number }) {
  return (
    <div className={styles.start}>
      <h2 className={styles.title}><span>Pigeon</span><span>Commute</span></h2>
      <ol className={styles.rules}>
        <li>
          <svg viewBox="0 0 40 30" aria-hidden="true">
            <rect x="4" y="13" width="32" height="12" rx="3" fill="#fdf0d8" stroke="#2b2140" strokeWidth="2.4" />
            <path d="M20 2 V9 M15.5 5.5 L20 10 L24.5 5.5" fill="none" stroke="#2b2140" strokeWidth="2.4" />
          </svg>
          Press to flap.
        </li>
        <li>
          <svg viewBox="0 0 40 30" aria-hidden="true">
            <path d="M3 13 L6 7 L12 6 L16 11 L14 17 L7 18 Z" fill="#f3a433" stroke="#2b2140" strokeWidth="2" strokeLinejoin="round" />
            <path d="M20 9 L23 5 L26 9 L29 5 L32 9 L35 5 L37 9 L38 28 H19 Z" fill="#d8a56a" stroke="#2b2140" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          Every crumb is worth more than the last, and makes you heavier.
        </li>
        <li>
          <svg viewBox="0 0 40 30" aria-hidden="true">
            <path d="M5 4 V30 M35 4 V30" stroke="#5a4675" strokeWidth="3" />
            <path d="M5 9 Q20 17 35 9" fill="none" stroke="#2b2140" strokeWidth="3" />
            <ellipse cx="20" cy="6.5" rx="6" ry="5" fill="#6478b0" stroke="#2b2140" strokeWidth="2" />
          </svg>
          Land on a wire to eat them. Only eaten crumbs count.
        </li>
      </ol>
      <p className={styles.go}>Space, click or tap to take off</p>
      {best > 0 && <p className={styles.best}>Best <b>{best}</b></p>}
    </div>
  );
}

interface ResultProps {
  readonly score: number;
  readonly best: number;
  readonly isBest: boolean;
  readonly bag: number;
  readonly stop: number;
  readonly ending: Ending;
}

function Result({ score, best, isBest, bag, stop, ending }: ResultProps) {
  return (
    <div className={styles.result} role="status">
      <p className={styles.happened}>{WHAT_HAPPENED[ending]}</p>
      <dl>
        <div><dt>Score</dt><dd data-testid="pigeon-final-score">{score}</dd></div>
        <div data-new={isBest}><dt>{isBest ? "New best" : "Best"}</dt><dd data-testid="pigeon-best-score">{best}</dd></div>
      </dl>
      <p>
        {stop === 0 ? "Never made it to a wire." : `Last stop: ${stopName(stop)}.`}
        {bag > 0 && ` Another ${bagValue(bag)} ${points(bagValue(bag))} stayed in the bag.`}
      </p>
      <p className={styles.go}>Space, click or tap to fly again</p>
    </div>
  );
}
