// Blotter: a plain notepad, for notes and for code that is not ready for Studio, Rowkeeper or Rash. It has no colors and
// finds no mistakes, because it is only paper.

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useOwnData } from "../../shared/hooks.ts";
import type { ComputerState } from "../state.ts";
import styles from "./Blotter.module.css";
import { addSheet, LONGEST_SHEET, MOST_SHEETS, newSheets, openSheet, positionIn, type Sheets, throwAway, titleOf, write } from "./sheets.ts";

const INDENT = "    ";

export function Blotter() {
  const [{ blotter = newSheets }, own] = useOwnData<ComputerState>("computer");
  const paper = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState(0);
  /** The sheet that the player wants to throw away, although there is something on it. */
  const [doubtful, setDoubtful] = useState<number | null>(null);
  const { id, text } = openSheet(blotter);
  const { line, column } = positionIn(text, cursor);

  const change = (next: Sheets) => own.setState({ ...own.getState(), blotter: next });
  const turnTo = (next: Sheets) => {
    setDoubtful(null);
    change(next);
  };
  // A sheet that comes to the top is ready to go on writing.
  useEffect(() => {
    const { value } = paper.current!;
    paper.current!.focus();
    paper.current!.setSelectionRange(value.length, value.length);
    setCursor(value.length);
  }, [id]);

  /** Tab indents, as in code. Shift+Tab leaves the paper, so that a player without a mouse gets out. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      document.execCommand("insertText", false, INDENT); // The only way that Ctrl+Z can still undo.
    }
  };

  return (
    <div className={styles.blotter}>
      <div className={styles.sheets} role="group" aria-label="Sheets">
        {blotter.sheets.map((sheet) => (
          <span key={sheet.id} className={styles.sheet} data-open={sheet.id === id}>
            <button type="button" aria-pressed={sheet.id === id} onClick={() => turnTo({ ...blotter, open: sheet.id })}>{titleOf(sheet.text)}</button>
            <button
              type="button"
              aria-label={`Throw away ${titleOf(sheet.text)}`}
              onClick={() => sheet.text.trim() ? setDoubtful(sheet.id) : turnTo(throwAway(blotter, sheet.id))}
            >
              ×
            </button>
          </span>
        ))}
        <button type="button" className={styles.add} disabled={blotter.sheets.length >= MOST_SHEETS} onClick={() => turnTo(addSheet(blotter))}>New sheet</button>
      </div>
      {doubtful !== null && (
        <div className={styles.doubt} role="alert">
          <span>Throw away “{titleOf(blotter.sheets.find((sheet) => sheet.id === doubtful)?.text ?? "")}”? Nobody will find it again.</span>
          <button type="button" onClick={() => turnTo(throwAway(blotter, doubtful))}>Throw away</button>
          <button type="button" onClick={() => setDoubtful(null)}>Keep</button>
        </div>
      )}
      <textarea
        key={id}
        ref={paper}
        aria-label="Notes"
        value={text}
        maxLength={LONGEST_SHEET}
        wrap={blotter.wrap ? "soft" : "off"}
        spellCheck={false}
        autoComplete="off"
        placeholder="Notes, commands, half a query. Nothing on this paper runs."
        onChange={(event) => change(write(blotter, event.target.value))}
        onSelect={(event) => setCursor(event.currentTarget.selectionEnd)}
        onKeyDown={onKeyDown}
      />
      <footer className={styles.footer}>
        <label><input type="checkbox" checked={blotter.wrap} onChange={(event) => change({ ...blotter, wrap: event.target.checked })} />Wrap long lines</label>
        <span>Line {line}, column {column}</span>
      </footer>
    </div>
  );
}
