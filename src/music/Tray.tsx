// The button next to the clock, and the small player that it opens. For a song that disturbs the work right now.

import { useEffect, useRef, useState } from "react";
import { useContextMenu } from "../shared/context-menu.ts";
import type { MusicTrayProps } from "../shared/parts.ts";
import { Buttons, Volume } from "./Controls.tsx";
import css from "./Music.module.css";
import { type Music, useMusic } from "./use-player.ts";

interface SmallPlayerProps {
  readonly music: Music;
  readonly onOpen: () => void;
}

function SmallPlayer({ music, onOpen }: SmallPlayerProps) {
  const play = useRef<HTMLButtonElement>(null);
  useEffect(() => play.current!.focus({ preventScroll: true }), []);
  return (
    <div className={css.small} role="dialog" aria-label="Hold Music">
      <p><strong>{music.song.title}</strong>{music.song.musician}</p>
      <Buttons music={music} play={play} />
      <Volume music={music} />
      <button type="button" className={css.whole} onClick={onOpen}>All songs</button>
    </div>
  );
}

export function Tray({ onOpen }: MusicTrayProps) {
  const music = useMusic();
  const { player, song, state: { playing } } = music;
  const [open, setOpen] = useState(false);
  const all = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useContextMenu();

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => !all.current!.contains(event.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);

  const text = playing ? `Hold Music: ${song.title}` : "Hold Music";
  return (
    <div
      ref={all}
      className={css.tray}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          button.current!.focus();
        }
      }}
    >
      {open && <SmallPlayer music={music} onOpen={() => { setOpen(false); onOpen(); }} />}
      <button
        ref={button}
        type="button"
        aria-label={text}
        title={text}
        aria-expanded={open}
        data-playing={playing}
        onClick={() => setOpen(!open)}
        onContextMenu={(event) => menu.open(event, [
          { label: playing ? "Pause" : "Play", run: player.toggle },
          { label: "Next song", run: () => player.skip(1) },
          { label: "All songs", run: onOpen },
        ])}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
          <path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" strokeWidth="2" />
          <ellipse cx="6" cy="18" rx="3.500" ry="2.800" fill="currentColor" />
          <ellipse cx="17" cy="16" rx="3.500" ry="2.800" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}
