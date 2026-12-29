// The office's layer of the page: the 3D scene at the back, the monitor's page over it, and the prompts on top.

import { Component, lazy, type ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGame, useGameState, useWork } from "../shared/hooks.ts";
import { subject } from "../shared/state.ts";
import type { OfficeProps } from "../shared/parts.ts";
import { findGraphics } from "./graphics.ts";
import { Hud } from "./hud.ts";
import { HudView } from "./HudView.tsx";
import { type Box, monitorBox } from "./monitor-box.ts";
import styles from "./Office.module.css";
import { PlainOffice } from "./PlainOffice.tsx";
import { atMonitor, isFree, look, takeOut } from "./player.ts";
import type { PlayerRig } from "./scene/player-rig.ts";

const Desk = lazy(() => import("./Desk.tsx").then(({Desk}) => ({default:Desk})));
const OfficeScene = lazy(() => import("./scene/OfficeScene.tsx"));

/** Works everywhere, also while the player types in the code editor, which uses every letter and Escape itself. */
const LOOK_AWAY_KEY = "F9";
/** The width of the 3D monitor's frame, in pixels. */
const FRAME = 26;
/** After this long, a player who waits for the 3D scene can already get around with buttons. */
const SLOW_MS = 6000;

/** If the scene cannot load or breaks, the player goes on with plain buttons. */
class SceneGuard extends Component<{ readonly onError: () => void; readonly children: ReactNode }, { readonly failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown) {
    console.warn("The 3D office stopped working.", error);
    this.props.onError();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function useSize() {
  const [size, setSize] = useState<{ width: number; height: number; shift: { x: number; y: number } } | null>(null);
  const observe = useCallback((element: HTMLElement | null) => {
    if (!element) {
      return;
    }
    const measure = () => {
      // What lies above the office may end in the middle of a pixel. Text on the monitor would then be blurred.
      const { left, top } = element.getBoundingClientRect();
      const shift = { x: Math.round(left) - left, y: Math.round(top) - top };
      setSize({ width: element.clientWidth, height: element.clientHeight, shift });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [size, observe] as const;
}

/** What the player can do from the monitor without the computer: open the notebook, look around, and talk to the duck. */
function MonitorEdge({ box, onLookAway }: { readonly box: Box; readonly onLookAway: () => void }) {
  const game = useGame();
  const id = useGameState(subject);
  const note = useGameState(s => id && s.desk.pins[id]);
  const job = useWork().builds.findLast(b => id && b.mission === id);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === LOOK_AWAY_KEY && !event.repeat && !game.getState().clock.paused && !game.getState().desk.section) {
        event.preventDefault();
        event.stopPropagation();
        onLookAway();
      }
    };
    // Catches the key before the code editor does.
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [game, onLookAway]);
  return (
    <>
      <div className={styles.edge} style={{ left: 0, width: box.left - FRAME }}>
        <button type="button" aria-label="My desk" title={note || "Inspect your desk"}
          onClick={()=>game.send({type:"desk/acted",action:{type:"view",section:"desk"}})}>
          My desk{note && <small>Note pinned</small>}
          {job && <small>#{job.number} · {job.status}</small>}
        </button>
        <button type="button" onClick={() => takeOut(game, "notebook")}>Training notes</button>
      </div>
      <div className={styles.edge} style={{ right: 0, width: box.left - FRAME }}>
        <button type="button" onClick={onLookAway}><kbd>{LOOK_AWAY_KEY}</kbd> Look around</button>
        <button type="button" onClick={() => takeOut(game, "duck")}>Talk to the duck</button>
      </div>
    </>
  );
}

export function Office({ screen }: OfficeProps) {
  const game = useGame();
  const [size, observe] = useSize();
  const [graphics] = useState(findGraphics);
  const [scene, setScene] = useState<"waiting" | "loading" | "ready" | "failed">(graphics === "none" ? "failed" : "waiting");
  const [slow, setSlow] = useState(false);
  const hud = useMemo(() => new Hud(), []);
  const rig = useRef<PlayerRig | null>(null);
  const monitor = useGameState(atMonitor);
  const panel = useGameState(s=>s.desk.section);
  const free = useGameState(isFree);
  const outside = useGameState((state) => state.player.place === "outside");
  const box = size && monitorBox(size.width, size.height);

  // Capture the opener before making the monitor inert. Returning from the room may have removed it.
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => game.listen(event => {
    if (event.type === "desk/acted" && event.action.type === "view" && event.action.section && !opener.current) {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== document.body) opener.current = active;
    }
  }), [game]);
  useEffect(() => {
    if (panel) return;
    const target = opener.current;
    opener.current = null;
    if (target?.isConnected && document.activeElement === document.body) target.focus({ preventScroll: true });
  }, [panel]);

  // The scene is big, so the first screen comes first.
  useEffect(() => {
    if (scene === "waiting") {
      const timer = setTimeout(() => setScene("loading"), 200);
      return () => clearTimeout(timer);
    }
    if (scene === "loading") {
      const timer = setTimeout(() => setSlow(true), SLOW_MS);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [scene]);

  const onReady = useCallback(() => setScene("ready"), []);
  const onFailed = useCallback(() => setScene("failed"), []);
  const onRig = useCallback((created: PlayerRig) => { rig.current = created; }, []);
  const lookAway = useCallback(() => {
    if (look(game, "room")) {
      rig.current?.catchMouse();
    }
  }, [game]);

  return (
    <div ref={observe} className={styles.office} data-scene={scene}>
      <div inert={!!panel}>
      {size && (scene === "loading" || scene === "ready") && (
        <div className={styles.scene}>
          <SceneGuard onError={onFailed}>
            <Suspense fallback={null}>
              <OfficeScene hud={hud} inSoftware={graphics === "software"} onReady={onReady} onRig={onRig} onLost={onFailed} />
            </Suspense>
          </SceneGuard>
        </div>
      )}
      {!monitor && !outside && scene === "failed" && <PlainOffice note="This browser cannot show the office in 3D, so here it is in words." />}
      {!monitor && !outside && (scene === "waiting" || scene === "loading") && (
        slow && free
          ? <PlainOffice note="The office is still loading. You can already get around with these buttons." />
          : <p className={styles.loading} role="status">The office is loading. Someone is turning on the lights.</p>
      )}
      {scene === "ready" && <HudView hud={hud} />}
      {monitor && box && (
        <div className={scene === "ready" ? `${styles.monitor} ${styles.appear}` : `${styles.monitor} ${styles.framed}`} style={{ ...box, left: box.left + size.shift.x, top: box.top + size.shift.y }} data-testid="monitor">
          {screen}
        </div>
      )}
      {monitor && (scene === "waiting" || scene === "loading") && <p className={styles.quiet} role="status">The rest of the office is loading.</p>}
      {monitor && box && free && <div hidden={!!panel}><MonitorEdge box={box} onLookAway={lookAway} /></div>}
      </div>
      {panel && free && <Suspense fallback={null}><Desk section={panel}/></Suspense>}
    </div>
  );
}
