// Lanternworks Studio: the code editor, with Build, Run tests and Git.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Diagnostic, SourceFiles } from "../../shared/computer.ts";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { changedFiles, type StudioResult } from "../state.ts";
import { useTools } from "../tools.ts";
import { FileList } from "./FileList.tsx";
import { GitPanel } from "./GitPanel.tsx";
import { mergeProgress } from "./merge-progress.ts";
import { MarksNote, MergeScreen } from "./MergeScreen.tsx";
import { type CodeEditor, createCodeEditor, createComparison, offerCodeHelp, showProblems } from "./monaco.ts";
import { ResultPanel } from "./ResultPanel.tsx";
import styles from "./Studio.module.css";
import { Welcome } from "./Welcome.tsx";

const PAUSE_BEFORE_CHECK_MS = 350;

export interface Place {
  readonly file: string;
  readonly line: number;
  readonly column: number;
}

/** The mistakes in the code as it is now, checked by the real compilers shortly after the player stops typing. */
function useLiveProblems(files: SourceFiles): readonly Diagnostic[] {
  const game = useGame();
  const [, { csharp, whenReady }] = useTools();
  const [problems, setProblems] = useState<readonly Diagnostic[]>([]);
  // The TypeScript compiler is slow. Ask it only when one of its files has changed.
  const react = useRef<{ text: string; result: Promise<readonly Diagnostic[]> } | null>(null);
  useEffect(() => {
    let outdated = false;
    const timer = setTimeout(async () => {
      await whenReady();
      const pages = JSON.stringify(Object.entries(files).filter(([name]) => /\.tsx?$/.test(name)));
      if (react.current?.text !== pages) {
        react.current = { text: pages, result: game.services.react.check(files) };
      }
      try {
        const found = (await Promise.all([csharp.check(files), react.current.result])).flat();
        if (!outdated) {
          setProblems(found);
        }
      } catch (error) {
        react.current = null;
        console.warn("The code could not be checked.", error);
      }
    }, PAUSE_BEFORE_CHECK_MS);
    return () => {
      outdated = true;
      clearTimeout(timer);
    };
  }, [files, game, csharp, whenReady]);
  return problems;
}

function Editor({ path, text, target, onCursor }: {
  readonly path: string;
  readonly text: string;
  readonly target: Place | null;
  readonly onCursor: (line: number, column: number) => void;
}) {
  const [, tools] = useTools();
  const container = useRef<HTMLDivElement>(null);
  const editor = useRef<CodeEditor | null>(null);
  useEffect(() => {
    editor.current = createCodeEditor(container.current!, { onEdit: tools.edit, onCursor });
    return () => editor.current?.dispose();
  }, [tools, onCursor]);
  useEffect(() => {
    editor.current?.show(path, text);
  }, [path, text]);
  useEffect(() => {
    if (target?.file === path) {
      editor.current?.goTo(target.line, target.column);
    }
  }, [path, target]);
  return <div className={styles.editor} ref={container} />;
}

function Comparison({ path, before, after }: { readonly path: string; readonly before: string; readonly after: string }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const comparison = createComparison(container.current!, path, before, after);
    return () => comparison.dispose();
  }, [path, before, after]);
  return <div className={styles.editor} ref={container} />;
}

export default function Studio() {
  const game = useGame();
  const [state, tools] = useTools();
  const { files, committed, studio, ready } = state;
  const { tabs, active, side, compared, merging } = studio;
  const [running, setRunning] = useState<StudioResult["kind"] | null>(null);
  const [target, setTarget] = useState<Place | null>(null);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const problems = useLiveProblems(files);
  const changes = useMemo(() => changedFiles({ files, committed }), [files, committed]);
  const inFront = useGameState(({ computer, player }) => computer.openTool === "studio" && player.view === "monitor");

  const progress = useMemo(() => mergeProgress(state), [state]);
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const besides = merging ?? compared; // Something that covers the editor.
  const shown = besides ?? active;
  useEffect(() => {
    if (inFront && shown) {
      game.send({ type: "code/file-opened", path: shown });
    }
  }, [game, inFront, shown]);
  useEffect(() => showProblems(problems), [problems, tabs, active]);
  useEffect(() => offerCodeHelp({
    complete: (path, line, column) => tools.csharp.complete(tools.workingFiles(), path, line, column),
    describeCall: (path, line, column) => tools.csharp.describeCall(tools.workingFiles(), path, line, column),
  }), [tools]);

  const open = useCallback((path: string) => {
    const { tabs: before } = tools.studioState();
    tools.updateStudio({ tabs: before.includes(path) ? before : [...before, path], active: path, compared: null, merging: null });
  }, [tools]);
  const openConflicts = useCallback((path: string) => tools.updateStudio({ merging: path, compared: null }), [tools]);
  const goToCommit = () => {
    flushSync(() => tools.updateStudio({ side: "git" }));
    messageBox.current?.focus();
  };
  const goTo = useCallback((place: Place) => {
    if (place.file in tools.workingFiles()) {
      open(place.file);
      setTarget({ ...place }); // A new object, so that a second click on the same place works too.
    }
  }, [open, tools]);
  const close = (path: string) => {
    const left = tabs.filter((tab) => tab !== path);
    tools.updateStudio({ tabs: left, active: active === path ? left[Math.max(0, tabs.indexOf(path) - 1)] ?? null : active });
  };
  const onCursor = useCallback((line: number, column: number) => setCursor({ line, column }), []);
  const run = async (kind: StudioResult["kind"]) => {
    setRunning(kind);
    try {
      await tools.build(kind);
    } catch (error) {
      console.error(error);
      tools.updateStudio({
        panel: "output",
        result: {
          kind, at: game.getState().clock.minutes, code: "",
          build: { outcome: "stopped", diagnostics: [], tests: [], milliseconds: 0, reason: `The compiler did not answer: ${(error as Error).message} Try again.` },
        },
      });
    } finally {
      setRunning(null);
    }
  };

  const errors = problems.filter(({ severity }) => severity === "error").length;
  // While there are conflicts to decide, the results have nothing useful to say: Git's marks alone cause dozens of errors.
  const deciding = progress?.step === "decide";
  return (
    <div className={styles.studio} data-deciding={merging !== null && deciding}>
      <div className={styles.toolbar}>
        <button type="button" disabled={!ready || running !== null} onClick={() => void run("build")}>
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2 5h8V2l4 4.500L10 11V8H2z" transform="translate(0 1.500)" fill="#8a5a12" /></svg>
          Build
        </button>
        <button type="button" disabled={!ready || running !== null} onClick={() => void run("tests")}>
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M4 2.500v11l9-5.500z" fill="#3b7a4b" /></svg>
          Run tests
        </button>
        <p role="status" className={styles.state}>
          {!ready ? "Opening the project…" : running === "build" ? "Building…" : running === "tests" ? "Building and running tests…" : <Outcome result={studio.result} />}
        </p>
        <p className={styles.project}>CustomerLookup</p>
      </div>

      <div className={styles.side}>
        <div className={styles.sideTabs} role="tablist">
          <button type="button" role="tab" aria-selected={side === "files"} onClick={() => tools.updateStudio({ side: "files" })}>Files</button>
          <button type="button" role="tab" aria-selected={side === "git"} onClick={() => tools.updateStudio({ side: "git" })}>
            Git{changes.length > 0 && <span className={styles.badge}>{changes.length}</span>}
          </button>
        </div>
        {side === "files"
          ? <FileList files={files} active={besides ? null : active} changes={changes} problems={problems} onOpen={open} />
          : <GitPanel changes={changes} progress={progress} messageBox={messageBox} onOpenConflicts={openConflicts} onTest={() => void run("tests")} />}
      </div>

      <div className={styles.center}>
        <div className={styles.tabs} role="tablist" aria-label="Open files">
          {tabs.map((path) => (
            <div key={path} className={path === active && !besides ? styles.activeTab : styles.tab}>
              <button type="button" role="tab" aria-selected={path === active && !besides} title={path} onClick={() => open(path)}>
                {path.replace(/^.*\//, "")}{files[path] !== committed[path] && <span title="Changed since the last commit"> •</span>}
              </button>
              <button type="button" aria-label={`Close ${path}`} onClick={() => close(path)}>×</button>
            </div>
          ))}
          {compared && (
            <div className={styles.activeTab}>
              <button type="button" role="tab" aria-selected>Changes in {compared.replace(/^.*\//, "")}</button>
              <button type="button" aria-label="Close the comparison" onClick={() => tools.updateStudio({ compared: null })}>×</button>
            </div>
          )}
          {merging && (
            <div className={styles.activeTab}>
              <button type="button" role="tab" aria-selected>Conflicts in {merging.replace(/^.*\//, "")}</button>
              <button type="button" aria-label="Close the conflicts" onClick={() => tools.updateStudio({ merging: null })}>×</button>
            </div>
          )}
        </div>
        {progress && !besides && active && progress.files.some(({ path }) => path === active) && <MarksNote path={active} onOpenConflicts={openConflicts} />}
        {merging && progress
          ? (
            <MergeScreen
              key={merging} path={merging} progress={progress} testing={running !== null}
              onOpenEditor={open} onOpenConflicts={openConflicts} onTest={() => void run("tests")} onCommit={goToCommit}
            />
          )
          : compared
          ? <Comparison path={compared} before={committed[compared] ?? ""} after={files[compared] ?? ""} />
          : active !== null && active in files
            ? <Editor path={active} text={files[active]!} target={target} onCursor={onCursor} />
            : <Welcome />}
      </div>

      {!(merging && deciding) && <ResultPanel problems={problems} onGoTo={goTo} />}

      <footer className={styles.statusBar}>
        <span>{deciding ? "Git's marks are still in the code" : errors > 0 ? `${errors} error${errors === 1 ? "" : "s"} in the code` : "No errors in the code"}</span>
        <span>Every change is saved</span>
        <span className={styles.right}>{active && !besides && `Line ${cursor.line}, column ${cursor.column}`}</span>
        <span>{active?.endsWith(".cs") ? "C# 6" : active?.endsWith(".sql") ? "SQL" : active ? "TypeScript" : ""}</span>
        <span>Branch: master</span>
      </footer>
    </div>
  );
}

function Outcome({ result }: { readonly result: StudioResult | null }) {
  if (!result) {
    return null;
  }
  const texts = {
    "passed": result.kind === "build" ? "Build passed" : "All tests passed",
    "tests failed": "Tests failed",
    "did not compile": "Build failed",
    "stopped": "Stopped",
  };
  return <span className={result.build.outcome === "passed" ? styles.good : styles.bad}>{texts[result.build.outcome]}</span>;
}
