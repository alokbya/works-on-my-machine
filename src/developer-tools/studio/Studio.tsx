// Lanternworks Studio: the code editor, with Build, Run tests and Git.

import { type MouseEvent, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { copyText, PASTE_REFUSED } from "../../shared/clipboard.ts";
import type { CSharpBuild, Diagnostic, SourceFiles } from "../../shared/computer.ts";
import { type MenuItem, useContextMenu } from "../../shared/context-menu.ts";
import { pathIn, REPO_FOLDER } from "../../shared/disk.ts";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { changedFiles, fingerprint, FIRST_OPEN_FOLDERS, type StudioResult, type StudioState } from "../state.ts";
import { useTools } from "../tools.ts";
import { currentBranch } from "../branches.ts";
import { fileName, folderOf, foldersAbove } from "../paths.ts";
import { resultOf } from "./code-search.ts";
import { FileTree } from "./FileTree.tsx";
import { GitPanel } from "./GitPanel.tsx";
import { useGitMenus } from "./git-menus.ts";
import { mergeProgress } from "./merge-progress.ts";
import { MarksNote, MergeScreen } from "./MergeScreen.tsx";
import { type CodeEditor, createCodeEditor, createComparison, offerCodeHelp, offerMenu, showProblems } from "./monaco.ts";
import { PackagePanel } from "./PackagePanel.tsx";
import { ResultPanel } from "./ResultPanel.tsx";
import { SearchPanel } from "./SearchPanel.tsx";
import styles from "./Studio.module.css";
import { testsIn } from "./tests-in-code.ts";
import { NO_VISITS, step, type Visit, visit } from "./visits.ts";
import { Welcome } from "./Welcome.tsx";

const PAUSE_BEFORE_CHECK_MS = 350;
const NOTHING: readonly Diagnostic[] = [];

export interface Place {
  readonly file: string;
  readonly line: number;
  readonly column: number;
}

/** What the status bar calls the language of a file. */
function languageName(path: string): string {
  const ending = /\.\w+$/.exec(path)?.[0] ?? "";
  return {
    ".cs": "C# 6", ".sql": "SQL", ".ts": "TypeScript", ".tsx": "TypeScript", ".json": "JSON", ".md": "Markdown", ".csproj": "XML", ".config": "XML",
  }[ending] ?? "Plain text";
}

/** The buttons on the side of a mouse. */
const BACK_BUTTON = 3;
const FORWARD_BUTTON = 4;

/**
 * The mistakes in the code as it is now, checked by the real compilers shortly after the player stops typing.
 * Null until the first check is done, which takes a few seconds while the compilers start.
 */
function useLiveProblems(files: SourceFiles): readonly Diagnostic[] | null {
  const game = useGame();
  const [, { csharp, whenReady }] = useTools();
  const [problems, setProblems] = useState<readonly Diagnostic[] | null>(null);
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

// Looking around unmounts the monitor. Remember focus only for a live game and the file that had it.
const resumeTyping = new WeakMap<ReturnType<typeof useGame>, string>();

function Editor({ path, text, target, onArrived, onCursor, onTabKey }: {
  readonly path: string;
  readonly text: string;
  readonly target: Visit | null;
  readonly onArrived: () => void;
  readonly onCursor: (line: number, column: number) => void;
  readonly onTabKey: (leaves: boolean) => void;
}) {
  const [, tools] = useTools();
  const game = useGame();
  const container = useRef<HTMLDivElement>(null);
  const editor = useRef<CodeEditor | null>(null);
  useEffect(() => {
    editor.current = createCodeEditor(container.current!, { onEdit: tools.edit, onCursor, onTabKey });
    return () => editor.current?.dispose();
  }, [tools, onCursor, onTabKey]);
  useEffect(() => {
    editor.current?.show(path, text);
  }, [path, text]);
  useEffect(() => {
    const previous = resumeTyping.get(game);
    resumeTyping.delete(game);
    const state = game.getState();
    if (previous === path && state.computer.openTool === "studio" && state.player.view === "monitor" &&
        !state.clock.paused && !state.desk.section && !state.people.visitor?.arrived) {
      editor.current?.focus();
    }
    return game.listen(event => {
      if (event.type === "player/looked-at" && event.view === "room" && container.current?.contains(document.activeElement)) {
        resumeTyping.set(game, path);
      }
    });
  }, [game, path]);
  useEffect(() => {
    if (target?.file === path) {
      if (target.line === undefined) {
        editor.current?.focus();
      } else {
        editor.current?.goTo(target.line, target.column ?? 1);
      }
      onArrived(); // Otherwise the editor would go there again whenever the player comes back to this file.
    }
  }, [path, target, onArrived]);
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
  const { tabs, active, side, compared, merging, folders: openFolders = FIRST_OPEN_FOLDERS } = studio;
  const menu = useContextMenu();
  const [running, setRunning] = useState<string | null>(null);
  /** The place to show in the editor. Without a line, the editor stays where it was and only gets the keyboard. */
  const [target, setTarget] = useState<Visit | null>(null);
  const [tabLeaves, setTabLeaves] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const found = useLiveProblems(files);
  const problems = found ?? NOTHING;
  const changes = useMemo(() => changedFiles({ files, committed }), [files, committed]);
  const inFront = useGameState(({ computer, player }) => computer.openTool === "studio" && player.view === "monitor");

  const progress = useMemo(() => mergeProgress(state), [state]);
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const besides = merging ?? compared; // Something that covers the editor.
  const shown = besides ?? active;
  useEffect(() => {
    if (inFront && shown) {
      game.send({ type: "code/file-opened", path: shown });
    }
  }, [game, inFront, shown]);
  useEffect(() => showProblems(problems), [problems, tabs, active]);
  const lastCursor = useRef({ line: 1, column: 1 });
  /** Where the player is in the code, unless something covers the editor. */
  const whereNow = useCallback((): Visit | null => {
    const { active: file, compared: comparing, merging: deciding } = tools.studioState();
    return file && !comparing && !deciding && file in tools.workingFiles() ? { file, ...lastCursor.current } : null;
  }, [tools]);
  const show = useCallback((path: string, visits: StudioState["visits"]) => {
    const { tabs: before, folders = FIRST_OPEN_FOLDERS } = tools.studioState();
    const above = foldersAbove(path).filter((folder) => !folders.includes(folder));
    tools.updateStudio({
      tabs: before.includes(path) ? before : [...before, path], active: path, compared: null, merging: null, visits,
      ...above.length > 0 && { folders: [...folders, ...above] },
    });
  }, [tools]);
  const goTo = useCallback((place: Visit) => {
    if (place.file in tools.workingFiles()) {
      show(place.file, visit(tools.studioState().visits ?? NO_VISITS, whereNow(), place));
      setTarget({ ...place }); // A new object, so that a second click on the same place works too.
    }
  }, [show, tools, whereNow]);
  const open = useCallback((file: string) => show(file, visit(tools.studioState().visits ?? NO_VISITS, whereNow(), { file })), [show, tools, whereNow]);
  const nextPlace = (by: -1 | 1) => step(tools.studioState().visits ?? NO_VISITS, by, whereNow(), (file) => file in tools.workingFiles());
  const goBy = (by: -1 | 1) => {
    const next = nextPlace(by);
    if (next) {
      show(next.to.file, next.visits);
      setTarget({ ...next.to });
    }
  };
  useEffect(() => offerCodeHelp({
    complete: (path, line, column) => tools.csharp.complete(tools.workingFiles(), path, line, column),
    describeCall: (path, line, column) => tools.csharp.describeCall(tools.workingFiles(), path, line, column),
    findDefinition: async (path, line, column) => {
      const place = await tools.csharp.findDefinition(tools.workingFiles(), path, line, column);
      return place && { ...place, text: tools.workingFiles()[place.file] ?? "" };
    },
    describeName: async (path, line, column) => {
      const compiler = path.endsWith(".cs") ? tools.csharp : /\.tsx?$/.test(path) ? game.services.react : null;
      return compiler && compiler.describeName(tools.workingFiles(), path, line, column);
    },
    search: async (what, path, line, column) => {
      const searched = tools.workingFiles();
      const found = await tools.csharp.search(what, searched, path, line, column);
      const result = found && resultOf(what, found, searched, { file: path, line });
      if (!result || "say" in result) {
        return result?.say ?? null;
      }
      if ("goTo" in result) {
        goTo(result.goTo);
      } else {
        tools.updateStudio({ panel: "found", found: result.list });
      }
      return null;
    },
    open: (file, line, column) => goTo({ file, line, column }),
  }), [game, tools, goTo]);

  const openConflicts = useCallback((path: string) => tools.updateStudio({ merging: path, compared: null }), [tools]);
  const goToCommit = () => {
    flushSync(() => tools.updateStudio({ side: "git" }));
    const box = messageBox.current!;
    box.focus();
    box.setSelectionRange(box.value.length, box.value.length);
  };
  const goToSearch = useCallback(() => {
    flushSync(() => tools.updateStudio({ side: "search" }));
    searchBox.current?.select();
  }, [tools]);
  useEffect(() => {
    if (!inFront) {
      return;
    }
    // On the whole page, because after a click next to the code nothing in Studio has the keyboard.
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.code === "KeyF") {
        event.preventDefault();
        goToSearch();
      } else if (event.altKey && event.code === "Home") {
        event.preventDefault(); // A key of Studio. Without this, the browser would leave the game for its home page.
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [inFront, goToSearch]);
  const close = (path: string) => {
    const left = tabs.filter((tab) => tab !== path);
    tools.updateStudio({ tabs: left, active: active === path ? left[Math.max(0, tabs.indexOf(path) - 1)] ?? null : active });
  };
  const closeOthers = (path: string) => tools.updateStudio({ tabs: [path], active: path, compared: null, merging: null });
  const toggle = (folder: string) =>
    tools.updateStudio({ folders: openFolders.includes(folder) ? openFolders.filter((path) => path !== folder) : [...openFolders, folder] });
  const onArrived = useCallback(() => setTarget(null), []);
  const onCursor = useCallback((line: number, column: number) => {
    lastCursor.current = { line, column };
    setCursor({ line, column });
  }, []);
  /** Otherwise the browser would leave the game. It does that when the button comes up. */
  const onSideButton = (event: MouseEvent) => {
    if (event.button === BACK_BUTTON || event.button === FORWARD_BUTTON) {
      event.preventDefault();
      if (event.type === "mouseup") {
        goBy(event.button === BACK_BUTTON ? -1 : 1);
      }
    }
  };
  /** `only`: one test, such as "DayTests.Adds", or all of a class, such as "DayTests". */
  const run = async (kind: StudioResult["kind"], ...only: readonly string[]) => {
    setRunning(kind === "build" ? "Building…" : only.length === 0 ? "Building and running tests…" : `Building and running only ${only.join(" and ")}…`);
    try {
      await tools.build(kind, "Debug", only);
    } catch (error) {
      console.error(error);
      tools.updateStudio({
        panel: "output",
        result: {
          kind, at: game.getState().clock.minutes, code: fingerprint(tools.workingFiles()), ...only.length > 0 && { only },
          build: { outcome: "stopped", diagnostics: [], tests: [], milliseconds: 0, reason: `The compiler did not answer: ${(error as Error).message} Try again.` },
        },
        passed: null,
      });
    } finally {
      setRunning(null);
    }
  };

  const canRun = ready && running === null;
  const runOnly = useEffectEvent((name: string) => canRun ? void run("tests", name) : menu.say("Something is still running. One moment."));
  const pasteRefused = useEffectEvent(() => menu.say(PASTE_REFUSED));
  const letBrowserNext = useEffectEvent(menu.letBrowserNext);
  useEffect(() => offerMenu({
    runTests: (name) => runOnly(name),
    letBrowserNext: () => letBrowserNext(),
    onPasteRefused: () => pasteRefused(),
  }), []);

  const showInFiles = (folder: string, inRash?: true) => game.send({ type: "disk/opened", path: folder ? pathIn(REPO_FOLDER, folder) : REPO_FOLDER, ...inRash && { inRash } });
  /** What a right-click on a file offers, wherever its name is. */
  const fileItems = (path: string): readonly MenuItem[] => {
    const classes = path.endsWith(".cs") ? testsIn(files[path] ?? "").map(({ name }) => name) : [];
    const change = changes.find((changed) => changed.path === path)?.change;
    return [
      path in files && { label: "Open", run: () => goTo({ file: path }) },
      classes.length > 0 && { label: "Run the tests in this file", disabled: !canRun, run: () => void run("tests", ...classes) },
      "line",
      { label: "Show in Files", run: () => showInFiles(folderOf(path)) },
      { label: "Copy the path", run: () => void copyText(path) },
      "line",
      // During a merge, this would also undo what the coworker did.
      change !== undefined && !progress && {
        label: "Undo all changes",
        ask: {
          question: change === "new"
            ? `${fileName(path)} is new. Undo deletes the file, and Git has no copy of it.`
            : `Undo all changes in ${fileName(path)}? The file will be as it is in your last commit.`,
          yes: "Undo", no: "Keep",
        },
        run: () => tools.repository.discard(path),
      },
    ];
  };
  const onFileMenu = (event: MouseEvent, path: string) => menu.open(event, fileItems(path));
  const gitMenus = useGitMenus(fileItems);

  const hasResults = studio.result !== null || studio.found !== undefined;
  const code = useMemo(() => hasResults ? fingerprint(files) : null, [hasResults, files]);
  const errors = problems.filter(({ severity }) => severity === "error").length;
  // While there are conflicts to decide, the results have nothing useful to say: Git's marks alone cause dozens of errors.
  const deciding = progress?.step === "decide";
  return (
    <div className={styles.studio} data-deciding={merging !== null && deciding} onMouseDown={onSideButton} onMouseUp={onSideButton}>
      <div className={styles.toolbar}>
        <StepButton label="Back" to={nextPlace(-1)?.to} onClick={() => goBy(-1)} />
        <StepButton label="Forward" to={nextPlace(1)?.to} onClick={() => goBy(1)} />
        <button type="button" disabled={!canRun} onClick={() => void run("build")}>
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2 5h8V2l4 4.500L10 11V8H2z" transform="translate(0 1.500)" fill="#8a5a12" /></svg>
          Build
        </button>
        <button type="button" disabled={!canRun} onClick={() => void run("tests")}>
          <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M4 2.500v11l9-5.500z" fill="#3b7a4b" /></svg>
          Run tests
        </button>
        <p role="status" className={styles.state}>
          {!ready ? "Opening the project…" : running ?? <Outcome result={studio.result} outdated={studio.result?.code !== code} />}
        </p>
        <p className={styles.project}>CustomerLookup</p>
      </div>

      <div className={styles.side}>
        <div className={styles.sideTabs} role="tablist">
          <button type="button" role="tab" aria-selected={side === "files"} onClick={() => tools.updateStudio({ side: "files" })}>Files</button>
          <button type="button" role="tab" aria-selected={side === "search"} title="Ctrl+Shift+F" onClick={goToSearch}>Search</button>
          <button type="button" role="tab" aria-selected={side === "git"} onClick={() => tools.updateStudio({ side: "git" })}>
            Git{changes.length > 0 && <span className={styles.badge}>{changes.length}</span>}
          </button>
          <button type="button" role="tab" aria-selected={side === "packages"} onClick={() => tools.updateStudio({ side: "packages" })}>Packages</button>
        </div>
        {side === "files"
          ? (
            <FileTree
              files={files} active={besides ? null : active} openFolders={openFolders} changes={changes} problems={problems}
              onOpen={(file) => goTo({ file })}
              onToggle={toggle}
              onFileMenu={onFileMenu}
              onFolderMenu={(event, folder) => menu.open(event, [
                { label: openFolders.includes(folder) ? "Close the folder" : "Open the folder", run: () => toggle(folder) },
                "line",
                { label: "Show in Files", run: () => showInFiles(folder) },
                { label: "Open in Rash", run: () => showInFiles(folder, true) },
                { label: "Copy the path", run: () => void copyText(folder) },
              ])}
            />
          )
          : side === "search"
          ? <SearchPanel files={files} text={studio.search ?? ""} box={searchBox} onText={(search) => tools.updateStudio({ search })} onOpen={goTo} onFileMenu={onFileMenu} />
          : side === "packages"
          ? <PackagePanel files={files} onEdit={tools.edit} onOpen={open} />
          : <GitPanel changes={changes} progress={progress} messageBox={messageBox} onOpenConflicts={openConflicts} onTest={() => void run("tests")} menus={gitMenus} />}
      </div>

      <div className={styles.center}>
        <div className={styles.tabs} role="tablist" aria-label="Open files">
          {tabs.map((path) => (
            <div
              key={path}
              className={path === active && !besides ? styles.activeTab : styles.tab}
              onContextMenu={(event) => menu.open(event, [
                { label: "Close", run: () => close(path) },
                { label: "Close the others", disabled: tabs.length < 2, run: () => closeOthers(path) },
                { label: "Close all", run: () => tools.updateStudio({ tabs: [], active: null }) },
                "line",
                ...fileItems(path).slice(1),
              ])}
            >
              <button type="button" role="tab" aria-selected={path === active && !besides} title={path} onClick={() => open(path)}>
                {fileName(path)}{files[path] !== committed[path] && <span title="Changed since the last commit"> •</span>}
              </button>
              <button type="button" aria-label={`Close ${path}`} onClick={() => close(path)}>×</button>
            </div>
          ))}
          {compared && (
            <div className={styles.activeTab}>
              <button type="button" role="tab" aria-selected>Changes in {fileName(compared)}</button>
              <button type="button" aria-label="Close the comparison" onClick={() => tools.updateStudio({ compared: null })}>×</button>
            </div>
          )}
          {merging && (
            <div className={styles.activeTab}>
              <button type="button" role="tab" aria-selected>Conflicts in {fileName(merging)}</button>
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
            ? <Editor path={active} text={files[active]!} target={target} onArrived={onArrived} onCursor={onCursor} onTabKey={setTabLeaves} />
            : <Welcome />}
      </div>

      {!(merging && deciding) && <ResultPanel problems={problems} checked={found !== null} code={code} onGoTo={goTo} onRun={canRun ? (only) => void run("tests", ...only ? [only] : []) : null} />}

      <footer className={styles.statusBar}>
        <span>{deciding ? "Git's marks are still in the code" : found === null ? "Checking the code…" : errors > 0 ? `${errors} error${errors === 1 ? "" : "s"} in the code` : "No errors in the code"}</span>
        <span>Every change is saved</span>
        {tabLeaves && active && !besides && <span>The Tab key leaves the editor (Ctrl+M)</span>}
        <span className={styles.right}>{active && !besides && `Line ${cursor.line}, column ${cursor.column}`}</span>
        <span>{shown && languageName(shown)}</span>
        <span>Branch: {currentBranch(state)}</span>
      </footer>
    </div>
  );
}

function StepButton({ label, to, onClick }: { readonly label: "Back" | "Forward"; readonly to: Visit | undefined; readonly onClick: () => void }) {
  return (
    <button
      type="button" className={styles.step} aria-label={label} disabled={!to} onClick={onClick}
      title={to ? `${label} to ${fileName(to.file)}${to.line ? `, line ${to.line}` : ""}` : label}
    >
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d={label === "Back" ? "M9.500 3L4.500 8l5 5M5 8h8" : "M6.500 3l5 5-5 5M11 8H3"} fill="none" stroke="#5d4f8c" strokeWidth="2" /></svg>
    </button>
  );
}

/** "Only 1 test ran, and it passed". For a run that says nothing about the other tests. */
function describePart({ tests }: CSharpBuild): string {
  const failed = tests.filter(({ crash }) => crash).length;
  return tests.length === 1
    ? `Only 1 test ran, and it ${failed ? "failed" : "passed"}`
    : `Only ${tests.length} tests ran, and ${failed === 0 ? "they passed" : failed === tests.length ? "all of them failed" : `${failed} of them failed`}`;
}

function Outcome({ result, outdated }: { readonly result: StudioResult | null; readonly outdated: boolean }) {
  if (!result) {
    return null;
  }
  const texts = {
    "passed": result.kind === "build" ? "Build passed" : "All tests passed",
    "tests failed": "Tests failed",
    "did not compile": "Build failed",
    "stopped": "Stopped",
  };
  const { build } = result;
  const text = build.skipped && build.tests.length > 0 ? describePart(build) : texts[build.outcome];
  return outdated
    ? <span className={styles.outdated}>{text}, before your last change</span>
    : <span className={build.outcome !== "passed" ? styles.bad : build.skipped ? styles.partly : styles.good}>{text}</span>;
}
