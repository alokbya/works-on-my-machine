// Blotter: a plain notepad, for notes and for code that is not ready for Studio, Rowkeeper or Rash. It has no colors and
// finds no mistakes, because it is only paper. A sheet stays without being saved. Saving puts it where Files and Rash see it.

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { subject } from "../../shared/state.ts";
import { copyText } from "../../shared/clipboard.ts";
import { useContextMenu } from "../../shared/context-menu.ts";
import { HOME, nameOf, parentOf } from "../../shared/disk.ts";
import { useDisk, useGame, useOwnData } from "../../shared/hooks.ts";
import { FilePicker, inDocuments } from "../files/FilePicker.tsx";
import type { ComputerState } from "../state.ts";
import styles from "./Blotter.module.css";
import {
  addSheet, belongsTo, changedElsewhere, followDisk, isSaved, labelOf, LONGEST_SHEET, MOST_SHEETS, newSheets, openFile, openSheet, positionIn, type Sheet,
  type Sheets, suggestName, throwAway, write,
} from "./sheets.ts";

const INDENT = "    ";

export function Blotter() {
  const game = useGame();
  const menu = useContextMenu();
  const [{ blotter = newSheets }, own] = useOwnData<ComputerState>("computer");
  const [{ files }, disk] = useDisk();
  const paper = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState(0);
  /** The sheet that the player wants to close, although there is something on it that is not in a file. */
  const [doubtful, setDoubtful] = useState<number | null>(null);
  const [asking, setAsking] = useState<"Open" | "Save" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const top = openSheet(blotter);
  const { id, text, file } = top;
  const { line, column } = positionIn(text, cursor);
  const elsewhere = changedElsewhere(top, files);
  const closing = blotter.sheets.find((sheet) => sheet.id === doubtful);

  const change = (next: Sheets) => own.setState({ ...own.getState(), blotter: next });
  const turnTo = (next: Sheets) => {
    setDoubtful(null);
    setProblem(null);
    change(next);
  };
  useEffect(() => {
    const next = followDisk(blotter, files);
    if (next !== blotter) {
      own.setState({ ...own.getState(), blotter: next });
    }
  }, [blotter, files, own]);
  // A sheet that comes to the top is ready to go on writing.
  useEffect(() => {
    const { value } = paper.current!;
    paper.current!.focus();
    paper.current!.setSelectionRange(value.length, value.length);
    setCursor(value.length);
  }, [id]);

  const saveTo = (path: string): string | null => {
    const trouble = disk.write(path, text);
    if (!trouble) {
      turnTo(belongsTo(blotter, path, text));
    }
    return trouble;
  };
  const save = () => {
    if (!file) {
      setAsking("Save");
    } else if (elsewhere === null) { // Otherwise the player has to decide first.
      setProblem(saveTo(file.path));
    }
  };
  const open = (path: string): string | null => {
    const next = openFile(blotter, path, files[path] ?? null);
    if (typeof next === "string") {
      return next;
    }
    turnTo(next);
    return null;
  };
  const canSave = elsewhere === null && !isSaved(top, files);
  const hasRoom = blotter.sheets.length < MOST_SHEETS;
  const addOne = () => turnTo(addSheet(blotter));
  /** Asks first if that loses something. */
  const close = (sheet: Sheet) => sheet.text.trim() && !isSaved(sheet, files) ? setDoubtful(sheet.id) : turnTo(throwAway(blotter, sheet.id));

  // Not earlier: nothing in Blotter takes the focus while the question where to save is open.
  useEffect(() => {
    if (asking === null) {
      paper.current!.focus();
    }
  }, [asking]);

  /** Tab indents, as in code. Shift+Tab leaves the paper, so that a player without a mouse gets out. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      document.execCommand("insertText", false, INDENT); // The only way that Ctrl+Z can still undo.
    }
  };

  return (
    <div
      className={styles.blotter}
      tabIndex={-1} // A click next to the paper stays in Blotter, and so does Ctrl+S.
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
          event.preventDefault(); // The real browser would save the game's page.
          if (asking === null) {
            event.shiftKey ? setAsking("Save") : save();
          }
        }
      }}
    >
      <div className={styles.desk} inert={asking !== null}>
        <div className={styles.tools} role="toolbar" aria-label="Blotter">
          <button type="button" onClick={()=>{
            const id = subject(game.getState());
            const field = paper.current;
            if (!id || !field) return;
            const line = text.slice(field.selectionStart,field.selectionEnd) || text.slice(0,field.selectionStart).split("\n").at(-1)! + text.slice(field.selectionStart).split("\n")[0];
            if (line.length>400 || /[\r\n]/.test(line)) return setProblem("Select a single line of up to 400 characters.");
            game.send({type:"desk/acted",action:{type:"draft",id,text:line}});
            game.send({type:"desk/acted",action:{type:"view",section:"notes"}});
          }}>Pin next step</button>
          <button type="button" onClick={() => setAsking("Open")}>Open</button>
          <button type="button" title="Ctrl+S" disabled={!canSave} onClick={save}>Save</button>
          <button type="button" title="Ctrl+Shift+S" onClick={() => setAsking("Save")}>Save as</button>
        </div>
        <div className={styles.sheets} role="group" aria-label="Sheets">
          {blotter.sheets.map((sheet) => (
            <span
              key={sheet.id}
              className={styles.sheet}
              data-open={sheet.id === id}
              onContextMenu={(event) => menu.open(event, [
                sheet.id !== id && { label: "Turn to this sheet", run: () => turnTo({ ...blotter, open: sheet.id }) },
                { label: sheet.file ? "Close" : "Throw away", run: () => close(sheet) },
                "line",
                sheet.file && { label: "Show in Files", run: () => game.send({ type: "disk/opened", path: parentOf(sheet.file!.path) }) },
                sheet.file && { label: "Copy the path", run: () => void copyText(`~/${sheet.file!.path}`) },
                "line",
                { label: "New sheet", disabled: !hasRoom, run: addOne },
              ])}
            >
              <button type="button" aria-pressed={sheet.id === id} title={sheet.file && `${HOME}/${sheet.file.path}`} onClick={() => turnTo({ ...blotter, open: sheet.id })}>
                {sheet.file && !isSaved(sheet, files) && <span role="img" aria-label="Not saved: ">● </span>}{labelOf(sheet)}
              </button>
              <button
                type="button"
                aria-label={`${sheet.file ? "Close" : "Throw away"} ${labelOf(sheet)}`}
                onClick={() => close(sheet)}
              >
                ×
              </button>
            </span>
          ))}
          <button type="button" className={styles.add} disabled={!hasRoom} onClick={addOne}>New sheet</button>
        </div>
        {closing && (
          <div className={styles.doubt} role="alert">
            <span>
              {closing.file
                ? `Close ${labelOf(closing)} without saving? The file stays as it is, and what you changed is gone.`
                : `Throw away “${labelOf(closing)}”? Nobody will find it again.`}
            </span>
            <button type="button" onClick={() => turnTo(throwAway(blotter, closing.id))}>{closing.file ? "Close" : "Throw away"}</button>
            <button type="button" onClick={() => setDoubtful(null)}>Keep</button>
          </div>
        )}
        {elsewhere !== null && (
          <div className={styles.doubt} role="alert">
            <span>Another program changed {nameOf(file!.path)} while you were writing.</span>
            <button type="button" onClick={() => turnTo(belongsTo(write(blotter, elsewhere), file!.path, elsewhere))}>Show the file</button>
            <button type="button" onClick={() => setProblem(saveTo(file!.path))}>Save mine over it</button>
          </div>
        )}
        {problem && <div className={styles.doubt} role="alert"><span>{problem}</span><button type="button" onClick={() => setProblem(null)}>OK</button></div>}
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
          onContextMenu={(event) => menu.open(event, [
            { label: "Save", keys: "Ctrl+S", disabled: !canSave, run: save },
            { label: "New sheet", disabled: !hasRoom, run: addOne },
          ])}
        />
        <footer className={styles.footer}>
          <label><input type="checkbox" checked={blotter.wrap} onChange={(event) => change({ ...blotter, wrap: event.target.checked })} />Wrap long lines</label>
          <span className={styles.path}>{file ? `~/${file.path}` : "Not in a file"}</span>
          <span>Line {line}, column {column}</span>
        </footer>
      </div>
      {asking && (
        <FilePicker
          action={asking}
          suggestion={file?.path ?? inDocuments(suggestName(text))}
          own={file?.path ?? null}
          onPick={(path) => {
            const trouble = asking === "Save" ? saveTo(path) : open(path);
            if (!trouble) {
              setAsking(null);
            }
            return trouble;
          }}
          onCancel={() => setAsking(null)}
        />
      )}
    </div>
  );
}
