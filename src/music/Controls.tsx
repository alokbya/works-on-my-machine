// The buttons and sliders that the whole player and the small one share.

import { type Ref, useEffect, useRef, useState } from "react";
import css from "./Music.module.css";
import { formatLength } from "./songs.ts";
import { type Music, useSeconds } from "./use-player.ts";

const SHAPES = {
  "Back": "M5 4h2.500v16H5zM20 4v16L8.500 12z",
  "Play": "M7 3.500v17L21 12z",
  "Pause": "M6 4h4.500v16H6zM13.500 4H18v16h-4.500z",
  "Next song": "M16.500 4H19v16h-2.500zM4 4v16l11.500-8z",
} as const;

interface ButtonProps {
  readonly name: keyof typeof SHAPES;
  readonly onClick: () => void;
  readonly disabled?: boolean;
  readonly button?: Ref<HTMLButtonElement> | undefined;
}

function Button({ name, onClick, disabled = false, button }: ButtonProps) {
  return (
    <button ref={button} type="button" aria-label={name} title={name} disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SHAPES[name]} fill="currentColor" /></svg>
    </button>
  );
}

/** `play` leads to the button in the middle, for a player that wants the focus there. */
export function Buttons({ music: { player, state, canPlay }, play }: { readonly music: Music; readonly play?: Ref<HTMLButtonElement> }) {
  return (
    <div className={css.buttons}>
      <Button name="Back" onClick={() => player.skip(-1)} />
      <Button name={state.playing ? "Pause" : "Play"} disabled={!canPlay} onClick={player.toggle} button={play} />
      <Button name="Next song" onClick={() => player.skip(1)} />
    </div>
  );
}

/** How far the song is. While the player drags the slider, the song goes on, and it jumps when they let go. */
export function Progress({ music: { player, song } }: { readonly music: Music }) {
  const seconds = useSeconds(player);
  const [wanted, setWanted] = useState<number | null>(null);
  const slider = useRef<HTMLInputElement>(null);
  const shown = Math.min(wanted ?? seconds, song.seconds);
  // The browser's own "change" comes once the player lets go, with the mouse and with a key. React only has "input". The end
  // of a key press would not do, because the phone keeps every key for itself.
  useEffect(() => {
    const element = slider.current!;
    const jump = () => {
      player.seek(Number(element.value));
      setWanted(null);
    };
    element.addEventListener("change", jump);
    return () => element.removeEventListener("change", jump);
  }, [player]);
  return (
    <div className={css.progress}>
      <span>{formatLength(shown)}</span>
      <input
        ref={slider}
        type="range"
        aria-label="Place in the song"
        aria-valuetext={`${formatLength(shown)} of ${formatLength(song.seconds)}`}
        min={0}
        max={song.seconds}
        value={shown}
        onChange={({ target }) => setWanted(Number(target.value))}
      />
      <span>{formatLength(song.seconds)}</span>
    </div>
  );
}

export function Volume({ music: { player, state } }: { readonly music: Music }) {
  return (
    <label className={css.volume}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor" />
        {state.volume > 0 && <path d="M16 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
      </svg>
      <input
        type="range"
        aria-label="Volume"
        min={0}
        max={100}
        value={Math.round(state.volume * 100)}
        onChange={({ target }) => player.setVolume(Number(target.value) / 100)}
      />
    </label>
  );
}
