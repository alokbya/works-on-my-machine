// SPIKE. The terminal window: ordinary HTML text, so that selecting, copying and screen readers work.

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { useOwnData } from "../../shared/hooks.ts";
import type { DeveloperState, TerminalEntry, TerminalState } from "../state.ts";
import { toolsFor } from "../tools.ts";
import { keepNewest, LINES_KEPT } from "./scrollback.ts";
import { REPO, shellFor } from "./shell.ts";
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

const EMPTY: TerminalState = { entries: [], lines: [], folder: REPO };

function Prompt({ path, branch }: TerminalEntry["prompt"]) {
  const name = useGameState((state) => state.player.name.toLowerCase() || "dev");
  return <span><span className={styles.green}>{name}@asset-0417</span> <span className={styles.yellow}>{path}</span>{branch && <span className={styles.cyan}> ({branch})</span>}{"\n$ "}</span>;
}

export default function Terminal() {
  const game = useGame();
  const [{ terminal = EMPTY }, own] = useOwnData<DeveloperState>("developer-tools");
  const { entries, lines } = terminal;
  const shell = shellFor(game, toolsFor(game, own), own);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [back, setBack] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); if (!busy) input.current?.focus(); }, [entries, busy]);

  /** Saved with the day, so the text is still there after the window closes or the page reloads. */
  const keep = (change: (now: TerminalState) => Partial<TerminalState>) => {
    const state = own.getState();
    const now = state.terminal ?? EMPTY;
    own.setState({ ...state, terminal: { ...now, ...change(now) } });
  };

  const onKeyDown = async (event: KeyboardEvent) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = Math.min(lines.length, Math.max(0, back + (event.key === "ArrowUp" ? 1 : -1)));
      setBack(next);
      setLine(next ? lines[lines.length - next]! : "");
    } else if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      keep(() => ({ entries: [] }));
    } else if (event.key === "Enter") {
      const prompt = shell.prompt();
      setLine("");
      setBack(0);
      if (line.trim()) {
        keep((now) => ({ lines: [...now.lines, line].slice(-LINES_KEPT) }));
      }
      if (line.trim() === "clear") {
        keep(() => ({ entries: [] }));
        return;
      }
      setBusy(true);
      const { text } = line.trim() ? await shell.run(line) : { text: "" };
      keep((now) => ({ entries: keepNewest([...now.entries, { prompt, line, text }]), folder: shell.folder() }));
      setBusy(false);
    }
  };

  return (
    <div className={styles.terminal} onClick={() => { if (getSelection()?.isCollapsed) input.current?.focus(); }}>
      <p>Rash, the Rebirthed Again Shell. Think before you press Enter.</p>
      <div role="log" aria-label="Terminal output">
        {entries.map((entry, index) => <pre key={index}><Prompt {...entry.prompt} />{entry.line}{"\n"}<Colored text={entry.text} /></pre>)}
      </div>
      <pre className={styles.now}><Prompt {...shell.prompt()} /><input ref={input} aria-label="Command" value={line} disabled={busy} spellCheck={false} autoComplete="off" onChange={(event) => setLine(event.target.value)} onKeyDown={onKeyDown} /></pre>
      <div ref={end} />
    </div>
  );
}
