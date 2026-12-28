// SPIKE. The terminal window: ordinary HTML text, so that selecting, copying and screen readers work.

import { type KeyboardEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useContextMenu } from "../../shared/context-menu.ts";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { useOwnData } from "../../shared/hooks.ts";
import { type DeveloperState, NEW_TERMINAL, type TerminalEntry, type TerminalState } from "../state.ts";
import { toolsFor } from "../tools.ts";
import { inColumns } from "./complete.ts";
import { keepNewest, LINES_KEPT } from "./scrollback.ts";
import { shellFor } from "./shell.ts";
import styles from "./Terminal.module.css";

const COLORS: Readonly<Record<string, string>> = { "1": styles.bold!, "31": styles.red!, "32": styles.green!, "33": styles.yellow!, "36": styles.cyan! };

/** Only the colors that this shell prints. */
function Colored({ text }: { readonly text: string }) {
  let color: string | undefined;
  return text.split(/\u001b\[(\d*)m/).map((part, index) => {
    if (index % 2 === 1) {
      color = COLORS[part];
      return null;
    }
    return <span key={index} className={color}>{part}</span>;
  });
}

/** "cd ~/Documents". Only a name with something unusual in it needs quotes. */
const goingTo = (folder: string): string =>
  `cd ~${folder && `/${/^[\w./-]+$/.test(folder) ? folder : `'${folder.replaceAll("'", `'\\''`)}'`}`}`;

function Prompt({ path, branch }: TerminalEntry["prompt"]) {
  const name = useGameState((state) => state.player.name.toLowerCase() || "dev");
  return <span><span className={styles.green}>{name}@asset-0417</span> <span className={styles.yellow}>{path}</span>{branch && <span className={styles.cyan}> ({branch})</span>}{"\n$ "}</span>;
}

export default function Terminal() {
  const game = useGame();
  const menu = useContextMenu();
  const [{ terminal = NEW_TERMINAL }, own] = useOwnData<DeveloperState>("developer-tools");
  const { entries, lines, goTo } = terminal;
  const shell = shellFor(game, toolsFor(game, own), own);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [back, setBack] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  /** The line that Tab left with several possibilities. The next Tab lists them. */
  const open = useRef<string>(null);
  /** A quick second Tab waits for what the first one changes. */
  const tabs = useRef(Promise.resolve());
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); if (!busy) input.current?.focus(); }, [entries, busy]);

  /** Saved with the day, so the text is still there after the window closes or the page reloads. */
  const keep = (change: (now: TerminalState) => Partial<TerminalState>) => {
    const state = own.getState();
    const now = state.terminal ?? NEW_TERMINAL;
    own.setState({ ...state, terminal: { ...now, ...change(now) } });
  };

  const clear = () => keep(() => ({ entries: [] }));

  const run = async (command: string) => {
    const prompt = shell.prompt();
    if (command.trim()) {
      keep((now) => ({ lines: [...now.lines, command].slice(-LINES_KEPT) }));
    }
    if (command.trim() === "clear") {
      clear();
      return;
    }
    setBusy(true);
    const { text } = command.trim() ? await shell.run(command) : { text: "" };
    keep((now) => ({ entries: keepNewest([...now.entries, { prompt, line: command, text }]), folder: shell.folder() }));
    setBusy(false);
  };

  // "Open in Rash" from another window. The command is on the screen, so that the player can type it the next time.
  const goThere = useEffectEvent((folder: string) => {
    const { terminal: { goTo: _done, ...now } = NEW_TERMINAL, ...state } = own.getState();
    own.setState({ ...state, terminal: now });
    void run(goingTo(folder));
  });
  useEffect(() => {
    if (goTo !== undefined && !busy) {
      goThere(goTo);
    }
  }, [goTo, busy]);

  const onTab = async () => {
    const field = input.current;
    if (!field?.value.trim()) {
      return;
    }
    const { value, selectionStart } = field;
    const { line: next, cursor, choices } = await shell.complete(value, selectionStart ?? value.length);
    if (field !== input.current || field.value !== value) {
      return; // The player typed on.
    }
    if (next !== value) {
      flushSync(() => setLine(next));
      field.setSelectionRange(cursor, cursor);
    } else if (choices.length > 0 && open.current === value) {
      keep((now) => ({ entries: keepNewest([...now.entries, { prompt: shell.prompt(), line: value, text: inColumns(choices) }]) }));
    }
    open.current = choices.length > 0 ? next : null;
  };

  const onKeyDown = async (event: KeyboardEvent) => {
    if (event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.altKey && line.trim()) {
      event.preventDefault(); // On an empty line, and with Shift, Tab leaves the terminal as everywhere else.
      tabs.current = tabs.current.then(onTab, onTab);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = Math.min(lines.length, Math.max(0, back + (event.key === "ArrowUp" ? 1 : -1)));
      setBack(next);
      setLine(next ? lines[lines.length - next]! : "");
    } else if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      clear();
    } else if (event.key === "Enter") {
      setLine("");
      setBack(0);
      await run(line);
    }
  };

  return (
    <div
      className={styles.terminal}
      onClick={() => { if (getSelection()?.isCollapsed) input.current?.focus(); }}
      onContextMenu={(event) => menu.open(event, [{ label: "Clear the window", keys: "Ctrl+L", disabled: entries.length === 0, run: clear }], input.current)}
    >
      <p>Rash, the Rebirthed Again Shell. Think before you press Enter.</p>
      <div role="log" aria-label="Terminal output">
        {entries.map((entry, index) => <pre key={index}><Prompt {...entry.prompt} />{entry.line}{"\n"}<Colored text={entry.text} /></pre>)}
      </div>
      <pre className={styles.now}><Prompt {...shell.prompt()} /><input ref={input} aria-label="Command" value={line} disabled={busy} spellCheck={false} autoComplete="off" onChange={(event) => setLine(event.target.value)} onKeyDown={onKeyDown} /></pre>
      <div ref={end} />
    </div>
  );
}
