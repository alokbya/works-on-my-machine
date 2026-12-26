// SPIKE. The terminal window: ordinary HTML text, so that selecting, copying and screen readers work.

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { useOwnData } from "../../shared/hooks.ts";
import type { DeveloperState } from "../state.ts";
import { toolsFor } from "../tools.ts";
import { createShell } from "./shell.ts";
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

interface Entry { readonly prompt: ReturnType<ReturnType<typeof createShell>["prompt"]>; readonly line: string; readonly text: string }

function Prompt({ path, branch }: Entry["prompt"]) {
  const name = useGameState((state) => state.player.name.toLowerCase() || "dev");
  return <span><span className={styles.green}>{name}@asset-0417</span> <span className={styles.yellow}>{path}</span>{branch && <span className={styles.cyan}> ({branch})</span>}{"\n$ "}</span>;
}

export default function Terminal() {
  const game = useGame();
  const [, own] = useOwnData<DeveloperState>("developer-tools");
  const shell = useMemo(() => createShell(game, toolsFor(game, own), own.getState, (files) => own.setState({ ...own.getState(), files })), [game, own]);
  const [entries, setEntries] = useState<readonly Entry[]>([]);
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [back, setBack] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); if (!busy) input.current?.focus(); }, [entries, busy]);

  const onKeyDown = async (event: KeyboardEvent) => {
    const lines = entries.map((entry) => entry.line).filter(Boolean);
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const next = Math.min(lines.length, Math.max(0, back + (event.key === "ArrowUp" ? 1 : -1)));
      setBack(next);
      setLine(next ? lines[lines.length - next]! : "");
    } else if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      setEntries([]);
    } else if (event.key === "Enter") {
      const prompt = shell.prompt();
      setLine("");
      setBack(0);
      if (line.trim() === "clear") {
        setEntries([]);
        return;
      }
      setBusy(true);
      const { text } = line.trim() ? await shell.run(line) : { text: "" };
      setEntries((all) => [...all, { prompt, line, text }]);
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
