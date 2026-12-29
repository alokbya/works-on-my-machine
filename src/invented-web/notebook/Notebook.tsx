// The training notebook in the player's hands: two pages at a time, tabs at the edge, and pages that turn.

import { useCallback, useEffect, useRef, useState } from "react";
import { useGameState, useOwnData } from "../../shared/hooks.ts";
import type { NotebookProps } from "../../shared/parts.ts";
import type { WebState } from "../state.ts";
import css from "./Notebook.module.css";
import PrinterPractice from "./PrinterPractice.tsx";
import { notes } from "./notes.tsx";

const LAST_SPREAD = notes.length - 2;

function Page({ number }: { readonly number: number }) {
  const { title, date, body } = notes[number]!;
  return (
    <>
      <h2>{title}</h2>
      {date && <p className={css.date}>{date}</p>}
      <div className={css.body}>{body}</div>
      <span className={css.number}>{number + 1}</span>
    </>
  );
}

export default function Notebook({ onClose }: NotebookProps) {
  const [state, own] = useOwnData<WebState>("invented-web");
  const practice = useGameState(s=>s.desk.practice);
  const [testing,setTesting] = useState(false);
  const paused = useGameState((game) => game.clock.paused);
  const open = Math.min(state.notebookPage, LAST_SPREAD);
  /** The pages that were open before, while a page is turning. */
  const [before, setBefore] = useState<number | null>(null);
  const book = useRef<HTMLDivElement>(null);

  const turnTo = useCallback((page: number) => {
    const current = own.getState().notebookPage;
    const next = Math.max(0, Math.min(LAST_SPREAD, page - page % 2));
    if (next !== current) {
      setBefore(matchMedia("(prefers-reduced-motion: reduce)").matches ? null : current);
      own.setState({ ...own.getState(), notebookPage: next });
    }
  }, [own]);

  useEffect(() => book.current?.focus(), []);

  useEffect(() => {
    if (paused) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (testing) {
        if (event.key==="Escape") setTesting(false);
        return;
      }
      const { notebookPage } = own.getState();
      if (/^[ad]$/i.test(event.key) && (event.ctrlKey || event.metaKey || event.altKey)) {
        return; // One of the browser's own shortcuts
      }
      switch (event.key) {
        case "ArrowRight": case "PageDown": case "d": case "D": turnTo(notebookPage + 2); break;
        case "ArrowLeft": case "PageUp": case "a": case "A": turnTo(notebookPage - 2); break;
        case "Home": turnTo(0); break;
        case "End": turnTo(LAST_SPREAD); break;
        case "Escape": onClose(); break;
        default: return;
      }
      event.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [paused, onClose, own, turnTo, testing]);

  if (testing) return <div className={css.scene}><PrinterPractice close={()=>setTesting(false)}/></div>;
  const forward = before !== null && before < open;
  // While a page turns, the side that it leaves already shows the new page, and the side where it lands the old one.
  const left = forward ? before : open;
  const right = before !== null && !forward ? before + 1 : open + 1;
  return (
    <div className={css.scene} onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={book} className={css.book} role="dialog" aria-label="Training notebook" tabIndex={-1}>
        <nav className={css.tabs} aria-label="Subjects">
          {notes.map(({ tab }, number) => tab && (
            <button key={tab} type="button" aria-current={number === open || number === open + 1 ? "page" : undefined} onClick={() => turnTo(number)}>{tab}</button>
          ))}
        </nav>
        <article className={css.left}><Page number={left} /></article>
        <article className={css.right}><Page number={right} /></article>
        {before !== null && (
          <div
            key={`${before}-${open}`}
            className={css.leaf}
            data-direction={forward ? "forward" : "back"}
            data-paused={paused || undefined}
            aria-hidden="true"
            onAnimationEnd={() => setBefore(null)}
          >
            <div className={css.right}><Page number={forward ? before + 1 : open + 1} /></div>
            <div className={css.left}><Page number={forward ? open : before} /></div>
          </div>
        )}
        <div className={css.rings} aria-hidden="true" />
        <button type="button" className={css.previous} aria-label="Previous page" disabled={open === 0} onClick={() => turnTo(open - 2)}>‹</button>
        <button type="button" className={css.next} aria-label="Next page" disabled={open === LAST_SPREAD} onClick={() => turnTo(open + 2)}>›</button>
        {practice && <button type="button" className={css.practice} onClick={()=>setTesting(true)}>Sam’s printer test</button>}
        <button type="button" className={css.close} onClick={onClose}>Put it away</button>
      </div>
    </div>
  );
}
