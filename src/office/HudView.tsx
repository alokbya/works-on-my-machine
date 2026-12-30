// The writing on top of the 3D office: what the keys do, the way to the desk, and the window loop.

import { useEffect, useState, useSyncExternalStore } from "react";
import { computerSign } from "../shared/computer-sign.ts";
import { useGame, useGameState, useOwnData } from "../shared/hooks.ts";
import { computerPhase } from "../shared/state.ts";
import type { Hud, Prompt } from "./hud.ts";
import { LOOP } from "./layout.ts";
import styles from "./Office.module.css";
import { hasAttention, type OfficeState } from "./player.ts";

const TOAST_MS = 5000;
/** Meters. After that the player knows the keys. */
const LEARNED = 18;

function PromptButton({ prompt: { key, label, run } }: { readonly prompt: Prompt }) {
  if (!run) {
    return <p className={styles.prompt}>{label}</p>;
  }
  // The keyboard belongs to walking, so these buttons cannot take the focus from it.
  return (
    <button type="button" className={styles.prompt} tabIndex={-1} onPointerDown={(event) => event.preventDefault()} onClick={run}>
      <kbd>{key}</kbd> {label}
    </button>
  );
}

export function HudView({ hud }: { readonly hud: Hud }) {
  const game = useGame();
  const { prompts, mouseCaught, cuts } = useSyncExternalStore(hud.subscribe, hud.getState);
  const active = useGameState(hasAttention);
  const place = useGameState((state) => state.player.place);
  const talking = useGameState((state) => state.people.visitor?.arrived === true && state.player.place === "desk");
  const phase = useGameState(computerPhase);
  const computer = useGameState(computerSign);
  const [{ loop, walked }] = useOwnData<OfficeState>("office");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => game.listen((event) => {
    if (event.type === "break/finished" && event.kind === "window-loop") {
      setToast("All the way around. The view has not changed, but you have moved.");
    }
    // PC-6: the phone covers this, so it has the same news.
    if ((event.type === "computer/ready" || event.type === "power/on") && game.getState().player.place !== "desk") {
      setToast("From your desk comes the sound of a computer that is ready.");
    }
  }), [game]);
  useEffect(() => {
    const timer = toast ? setTimeout(() => setToast(null), TOAST_MS) : undefined;
    return () => clearTimeout(timer);
  }, [toast]);

  const seated = place === "desk" || place === "bathroom-stall";
  return (
    <div className={styles.hud}>
      {cuts > 0 && <div key={cuts} className={styles.cut} />}
      {active && mouseCaught && <div className={styles.dot} />}
      <div ref={(element) => { hud.marker = element; }} className={styles.marker} style={{ visibility: "hidden" }} data-computer={computer ? phase : undefined}>
        Your desk{computer && `: ${computer}`}
      </div>
      {active && place === "window-loop" && loop.length > 0 && (
        <div className={styles.loop} role="progressbar" aria-label="Window loop" aria-valuenow={loop.length} aria-valuemin={0} aria-valuemax={LOOP.length}>
          <span>Window loop</span>
          <span className={styles.track}><span style={{ width: `${(loop.length / LOOP.length) * 100}%` }} /></span>
        </div>
      )}
      {toast && <p className={styles.toast} role="status">{toast}</p>}
      {active && prompts.length > 0 && (
        <div className={styles.prompts} data-seated={place==="desk" && !talking}>{prompts.map((prompt) => <PromptButton key={prompt.label} prompt={prompt} />)}</div>
      )}
      {active && !talking && (mouseCaught ? walked < LEARNED && !seated : true) && (
        <div className={styles.keys}>
          {!seated && <><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk</span> <span><kbd>Shift</kbd> hurry</span> <span><kbd>P</kbd> phone</span> </>}
          {mouseCaught
            ? <div>Move the mouse to look around. <span><kbd>Esc</kbd> frees it.</span></div>
            : <div>{seated ? "Click" : "Click, or start walking,"} to look around with the mouse.</div>}
        </div>
      )}
    </div>
  );
}
