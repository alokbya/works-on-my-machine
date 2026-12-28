// The start menu of Fenestra, the system on the player's computer (PC-7): the applications, what kind of day it is, and
// the way to sleep, restart and shut down (PC-9).

import { useEffect, useRef, useState } from "react";
import { BLOCKED_SITES } from "../../shared/blocked-sites.ts";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { STAGES } from "../../shared/story.ts";
import { formatTime } from "../../shared/time.ts";
import { ToolIcon } from "../icons.tsx";
import { TOOL_ORDER, TOOLS } from "../state.ts";
import { useOpen } from "../windows.ts";
import css from "./StartMenu.module.css";
import { HOROSCOPE, NEWS, quote, STOCKS, stockAddress } from "./today.ts";

const APPLICATIONS = [...TOOL_ORDER].sort((a, b) => TOOLS[a].name.localeCompare(TOOLS[b].name));

function Change({ by }: { readonly by: number }) {
  const direction = by > 0 ? "up" : by < 0 ? "down" : "same";
  return <span className={css[direction]}>{by > 0 ? "▲" : by < 0 ? "▼" : "■"} {Math.abs(by).toFixed(2)}</span>;
}

const POWER = [
  { label: "Sleep", note: "Everything stays open", event: "power/asleep" },
  { label: "Restart", note: "Closes every window", event: "power/starting" },
  { label: "Shut down", note: "Closes every window", event: "power/off" },
] as const;

/** Two clicks for each of them, because a restart takes a while. Nothing gets lost, so there is no question. */
function PowerOptions() {
  const game = useGame();
  const [open, setOpen] = useState(false);
  return (
    <div className={css.power}>
      {open && (
        <ul id="power-options">
          {POWER.map(({ label, note, event }) => (
            <li key={label}><button type="button" aria-label={label} onClick={() => game.send({ type: event })}>{label}<small>{note}</small></button></li>
          ))}
        </ul>
      )}
      <button type="button" aria-expanded={open} aria-controls="power-options" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true">
          <path d="M16 4v12M10 8a10 10 0 1 0 12 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
        Power
      </button>
    </div>
  );
}

export function StartMenu({ onClose }: { readonly onClose: () => void }) {
  const game = useGame();
  const open = useOpen();
  const minutes = useGameState((state) => Math.floor(state.clock.minutes));
  const isTuesday = useGameState((state) => state.clock.day === "tuesday");
  const isFree = useGameState((state) => STAGES[state.story.stage].free);
  const fullName = useGameState((state) => state.player.fullName);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => menu.current!.focus(), []);

  const visit = (address: string) => {
    onClose();
    open("browser");
    game.send({ type: "browser/navigated", address });
  };
  return (
    <>
      <div className={css.cover} onPointerDown={onClose} />
      <div
        ref={menu}
        className={css.menu}
        role="dialog"
        aria-label="Fenestra"
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onClose();
          }
        }}
      >
        <div className={css.left}>
          <nav aria-label="Applications">
            <h2>Applications</h2>
            <ul>
              {APPLICATIONS.map((tool) => (
                <li key={tool}>
                  <button type="button" onClick={() => { onClose(); open(tool); }}><ToolIcon tool={tool} size={22} />{TOOLS[tool].name}</button>
                </li>
              ))}
            </ul>
          </nav>
          {fullName && <p className={css.player}>{fullName}</p>}
          {isFree && <PowerOptions />}
        </div>
        <div className={css.today}>
          <header>
            <h2>{isTuesday ? "Tuesday" : "Wednesday"}</h2>
            <p>November {isTuesday ? 17 : 18}, 2015 <span>{formatTime(minutes)}</span></p>
          </header>
          <button type="button" className={css.story} onClick={() => visit(NEWS.address)}>
            <small>{BLOCKED_SITES["plainsdispatch.example"].name}</small>
            <strong>{NEWS.headline}</strong>
            <span>{NEWS.text}</span>
          </button>
          <button type="button" className={css.story} onClick={() => visit(HOROSCOPE.address)}>
            <small>{BLOCKED_SITES["starsandsuch.example"].name}</small>
            <strong>{HOROSCOPE.sign}</strong>
            <span>{HOROSCOPE.text}</span>
          </button>
          <section className={css.stocks} aria-label="Stocks">
            <small>{BLOCKED_SITES["closingbell.example"].name}</small>
            {STOCKS.map((stock) => {
              const { price, change } = quote(stock, minutes);
              return (
                <button key={stock.symbol} type="button" title={stock.company} onClick={() => visit(stockAddress(stock))}>
                  <b>{stock.symbol}</b> <span>{price.toFixed(2)}</span> <Change by={change} />
                </button>
              );
            })}
          </section>
        </div>
      </div>
    </>
  );
}
