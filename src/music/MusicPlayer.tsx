// Hold Music: the whole player, as an app on the phone and as a window on the monitor.

import { useEffect, useRef, useState } from "react";
import { useGame, useGameState } from "../shared/hooks.ts";
import type { MusicPlayerProps } from "../shared/parts.ts";
import { Buttons, Progress, Volume } from "./Controls.tsx";
import { Cover } from "./Cover.tsx";
import css from "./Music.module.css";
import { formatLength, licenseAddress, licenseName, SONGS } from "./songs.ts";
import { type Music, useMusic } from "./use-player.ts";

/** Where the sound comes out, or why it does not. */
function Headphones({ music: { state, canPlay } }: { readonly music: Music }) {
  const game = useGame();
  const areOn = useGameState(({ player }) => player.headphones === true);
  const atDesk = useGameState(({ player }) => player.place === "desk");
  return (
    <p className={css.headphones} role="status">
      {state.trouble
        ? "The song did not arrive. Check your connection, then press play."
        : areOn ? "Your headphones are on. "
        : canPlay ? "Your headphones are on the desk. Play puts them on."
        : "Your headphones are on your desk."}
      {areOn && atDesk && !state.trouble && <button type="button" onClick={() => game.send({ type: "headphones/taken-off" })}>Take them off</button>}
    </p>
  );
}

function SongList({ music: { player, state, canPlay } }: { readonly music: Music }) {
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest" }); // New browsers answer with a promise, and React expects nothing.
  }, [state.song]);
  return (
    <ol className={css.songs}>
      {SONGS.map(({ id, title, musician, seconds }) => (
        <li key={id}>
          <button
            ref={id === state.song ? current : null}
            type="button"
            aria-current={id === state.song}
            disabled={!canPlay}
            onClick={() => id === state.song ? player.toggle() : player.choose(id)}
          >
            <span><strong>{title}</strong>{musician}</span>
            <span>{formatLength(seconds)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** What the licenses of the songs ask for. The links open outside of the game. */
function Credits() {
  return (
    <div className={css.credits}>
      <p>
        Kevin MacLeod (incompetech.com) wrote and recorded these songs, and lets everyone use them for free. For this game,
        the files were made smaller, and all songs about equally loud.
      </p>
      <ul>
        {SONGS.map((song) => (
          <li key={song.id}>
            <a href={song.page} target="_blank" rel="noopener noreferrer">“{song.title}” by {song.musician}</a>
            {", "}
            <a href={licenseAddress(song)} target="_blank" rel="noopener noreferrer">{licenseName(song)}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MusicPlayer({ on }: MusicPlayerProps) {
  const music = useMusic();
  const { song } = music;
  const [credits, setCredits] = useState(false);
  const play = useRef<HTMLButtonElement>(null);
  // On the phone, the space bar plays and pauses, because nothing else needs it there.
  useEffect(() => {
    if (on === "phone") {
      play.current!.focus({ preventScroll: true });
    }
  }, [on]);

  return (
    <div className={css.player} data-on={on}>
      <section className={css.now} aria-label="Now playing">
        <div className={css.cover}><Cover song={song} /></div>
        <h3>{song.title}</h3>
        <p>{song.musician}</p>
        <Progress music={music} />
        <Buttons music={music} play={play} />
        <Volume music={music} />
        <Headphones music={music} />
      </section>
      <section className={css.all} aria-label={credits ? "Credits" : "Songs"}>
        <header>
          <p>{credits ? "Thank you for holding." : "Your call is important to us."}</p>
          <button type="button" aria-pressed={credits} onClick={() => setCredits(!credits)}>{credits ? "Songs" : "Credits"}</button>
        </header>
        {credits ? <Credits /> : <SongList music={music} />}
      </section>
    </div>
  );
}
