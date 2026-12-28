// Monaco with only the parts that Lanternworks Studio uses. This file is large, so Studio loads it when it opens.

import * as monaco from "monaco-editor/editor/editor.api";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import "monaco-editor/features/bracketMatching/register";
import "monaco-editor/features/caretOperations/register";
import "monaco-editor/features/clipboard/register";
import "monaco-editor/features/codicon/register";
import "monaco-editor/features/comment/register";
import "monaco-editor/features/contextmenu/register";
import "monaco-editor/features/cursorUndo/register";
import "monaco-editor/features/diffEditor/register";
import "monaco-editor/features/find/register";
import "monaco-editor/features/folding/register";
import "monaco-editor/features/gotoError/register";
import "monaco-editor/features/gotoSymbol/register";
import "monaco-editor/features/hover/register";
import "monaco-editor/features/indentation/register";
import "monaco-editor/features/lineSelection/register";
import "monaco-editor/features/linesOperations/register";
import "monaco-editor/features/multicursor/register";
import "monaco-editor/features/parameterHints/register";
import "monaco-editor/features/smartSelect/register";
// The list of suggestions. "features/suggest/register" sounds right, but holds only a part that nobody uses here.
import "monaco-editor/editor/contrib/suggest/browser/suggestController";
import "monaco-editor/features/toggleTabFocusMode/register";
import "monaco-editor/features/wordHighlighter/register";
import "monaco-editor/features/wordOperations/register";
// @ts-expect-error Monaco has no types for its inner parts.
import { MessageController } from "monaco-editor/editor/contrib/message/browser/messageController";
// @ts-expect-error As above.
import { StandaloneServices } from "monaco-editor/editor/standalone/browser/standaloneServices";
import "monaco-editor/languages/definitions/csharp/register";
import "monaco-editor/languages/definitions/markdown/register";
import "monaco-editor/languages/definitions/sql/register";
import "monaco-editor/languages/definitions/typescript/register";
import "monaco-editor/languages/definitions/xml/register";
// @ts-expect-error As above.
import { IContextMenuService, IContextViewService } from "monaco-editor/platform/contextview/browser/contextView";
// @ts-expect-error As above.
import { IClipboardService } from "monaco-editor/platform/clipboard/common/clipboardService";
// @ts-expect-error As above.
import { IStorageService } from "monaco-editor/platform/storage/common/storage";
import type { Completion, Diagnostic, NameDescription } from "../../shared/computer.ts";
import type { CallDescription, CodePlace, CodeSearch } from "../csharp/client.ts";
import { testsAt, testsIn } from "./tests-in-code.ts";

globalThis.MonacoEnvironment = { getWorker: () => new EditorWorker() };

const THEME = "lanternworks";
monaco.editor.defineTheme(THEME, {
  base: "vs",
  inherit: true,
  rules: [
    { token: "keyword", foreground: "5b3fa8" },
    { token: "string", foreground: "a3502b" },
    { token: "comment", foreground: "5f7a52" },
    { token: "number", foreground: "1b6b75" },
    { token: "type", foreground: "1b6b75" },
    { token: "tag", foreground: "7a3b6b" },
  ],
  colors: {
    "editor.background": "#fffdf8",
    "editor.lineHighlightBackground": "#f6f0e1",
    "editorLineNumber.foreground": "#a59f8c",
    "editorLineNumber.activeForeground": "#4b3f72",
    "editor.selectionBackground": "#d9d0f0",
    "editorCursor.foreground": "#4b3f72",
    "editorSuggestWidget.background": "#fbfaf6",
    "editorSuggestWidget.border": "#8f82b3",
    "editorSuggestWidget.selectedBackground": "#5d4f8c",
    "editorSuggestWidget.highlightForeground": "#a3502b",
    "editorSuggestWidget.focusHighlightForeground": "#ffd97a",
    "editorHoverWidget.background": "#fbfaf6",
    "editorHoverWidget.border": "#8f82b3",
    "menu.background": "#fbfaf6",
    "menu.foreground": "#2b2740",
    "menu.border": "#8f82b3",
    "list.hoverBackground": "#dcd4ee", // Also marks the line of a menu under the mouse.
    "list.hoverForeground": "#2b2740",
  },
});
// The declaration next to the list, such as "DateTime DateTime.AddDays(double value)". Monaco hides it until somebody
// finds the key for it, and remembers that here.
StandaloneServices.get(IStorageService).store("expandSuggestionDocs", true, 0, 0);

/** Moves a menu to where the player can see all of it. Monaco only knows the size of the browser, and not the edge of the game's monitor. */
function keepVisible(menu: HTMLElement): void {
  menu.getAnimations({ subtree: true }).forEach((animation) => animation.finish()); // A menu that still grows has no size yet.
  const { left, top, right, bottom } = menu.getBoundingClientRect();
  let [across, down] = [0, 0];
  for (let around = menu.closest(".context-view:not(.monaco-submenu)")?.parentElement; around; around = around.parentElement) {
    if (getComputedStyle(around).overflow !== "visible") {
      const edge = around.getBoundingClientRect();
      across = Math.max(edge.left - left, Math.min(across, edge.right - right));
      down = Math.max(edge.top - top, Math.min(down, edge.bottom - bottom));
    }
  }
  menu.style.left = `${parseFloat(menu.style.left) + across}px`;
  menu.style.top = `${parseFloat(menu.style.top) + down}px`;
}
const submenus = new MutationObserver((changes) => {
  for (const added of changes.flatMap(({ addedNodes }) => [...addedNodes])) {
    if (added instanceof HTMLElement && added.classList.contains("monaco-submenu")) {
      keepVisible(added);
    }
  }
});
StandaloneServices.get(IContextMenuService).onDidShowContextMenu(() => {
  const menu = StandaloneServices.get(IContextViewService).getContextViewElement() as HTMLElement;
  keepVisible(menu);
  submenus.observe(menu, { childList: true, subtree: true });
});

/** What the editor's own menu needs from the rest of the game. */
export interface CodeMenu {
  /** Runs one test, such as "DayTests.Adds", or all tests of a class, such as "DayTests". */
  runTests(name: string): void;
  /** The next right-click opens the browser's own menu. */
  letBrowserNext(): void;
  /** The browser does not let the page read the clipboard. */
  onPasteRefused(): void;
}
let menu: CodeMenu | null = null;

// By itself, Monaco says nothing at all when the browser refuses.
const clipboard = StandaloneServices.get(IClipboardService);
const readOwnClipboard = clipboard.readText.bind(clipboard);
clipboard.readText = async (type?: string): Promise<string> => {
  if (type) {
    return readOwnClipboard(type);
  }
  try {
    return await navigator.clipboard.readText();
  } catch {
    menu?.onPasteRefused();
    return "";
  }
};

/** Whether the cursor is in a test, or in a class with tests. */
const [IN_TEST, IN_TEST_CLASS] = ["lanternworksInTest", "lanternworksInTestClass"];

/** Fills the menu of the editor. It is Monaco's own menu, so that there is only one. Returns how to take the entries out again. */
export function offerMenu(offered: CodeMenu): () => void {
  menu = offered;
  const run = (what: "test" | "testClass") => (editor: monaco.editor.ICodeEditor) => {
    const name = testsAt(testsIn(editor.getModel()!.getValue()), editor.getPosition()!.lineNumber)[what];
    if (name) {
      offered.runTests(name);
    }
  };
  // Monaco puts "navigation" first, and then the other groups from A to Z.
  const actions = [
    monaco.editor.addEditorAction({ id: "lanternworks.run-test", label: "Run This Test", contextMenuGroupId: "0_tests", contextMenuOrder: 1, precondition: IN_TEST, run: run("test") }),
    monaco.editor.addEditorAction({
      id: "lanternworks.run-tests-in-class", label: "Run All Tests in This Class", contextMenuGroupId: "0_tests", contextMenuOrder: 2, precondition: IN_TEST_CLASS,
      run: run("testClass"),
    }),
    monaco.editor.addEditorAction({ id: "lanternworks.browser-menu", label: "Browser's Own Menu", contextMenuGroupId: "z_browser", run: () => offered.letBrowserNext() }),
  ];
  return () => {
    actions.forEach((action) => action.dispose());
    menu = null;
  };
}

const SMALL_TEXT = { fontSize: 14, lineHeight: 20 } as const;
/** For an editor with room for about 25 lines or more. */
const LARGE_TEXT = { fontSize: 16, lineHeight: 23 } as const;
const LARGE_FROM_HEIGHT = 580;

const OPTIONS: monaco.editor.IEditorOptions & monaco.editor.IGlobalEditorOptions = {
  theme: THEME,
  automaticLayout: true,
  editContext: false, // Typing goes to a normal text field, so other folders see that these keys are not for them.
  fontFamily: "Consolas, Menlo, 'DejaVu Sans Mono', monospace",
  ...SMALL_TEXT,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  fixedOverflowWidgets: true, // Otherwise a small window cuts off the messages that appear over the code.
  useShadowDOM: false, // With the line above, the theme's colors do not reach a menu in a shadow root. It would be see-through.
  renderLineHighlight: "all",
  padding: { top: 6 },
  // Only Enter and Tab take a suggestion. Otherwise a player who ignores the list and types on would get names by accident.
  acceptSuggestionOnCommitCharacter: false,
  acceptSuggestionOnEnter: "smart",
  suggest: { showIcons: false },
};

function languageOf(path: string): string {
  const [, ending = ""] = /\.(\w+)$/.exec(path) ?? [];
  return {
    cs: "csharp", sql: "sql", ts: "typescript", tsx: "typescript", json: "typescript", md: "markdown", csproj: "xml", config: "xml",
  }[ending] ?? "plaintext";
}

const addressOf = (path: string) => monaco.Uri.from({ scheme: "bank", path: `/${path}` });
const pathOf = (model: monaco.editor.ITextModel) => model.uri.path.slice(1);
const views = new Map<string, monaco.editor.ICodeEditorViewState | null>();

/** The text of a file inside Monaco, with its own history for undo. It lives as long as the page. */
function modelOf(path: string, text: string): monaco.editor.ITextModel {
  let model = monaco.editor.getModel(addressOf(path));
  if (!model) {
    model = monaco.editor.createModel(text, languageOf(path), addressOf(path));
    model.setEOL(monaco.editor.EndOfLineSequence.LF);
    model.updateOptions({ tabSize: path.endsWith(".cs") ? 4 : 2, insertSpaces: true });
  } else if (model.getValue() !== text) {
    // Something else changed the file, such as a pull. The player can still undo that.
    model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null);
  }
  return model;
}

export interface CodeEditor {
  /** Shows a file, or takes over a text that changed outside of the editor. */
  show(path: string, text: string): void;
  goTo(line: number, column: number): void;
  focus(): void;
  dispose(): void;
}

interface EditorEvents {
  onEdit(path: string, text: string): void;
  onCursor(line: number, column: number): void;
  /** Ctrl+M decides whether the Tab key indents or leaves the editor, for players without a mouse. */
  onTabKey(leaves: boolean): void;
}

export function createCodeEditor(container: HTMLElement, { onEdit, onCursor, onTabKey }: EditorEvents): CodeEditor {
  const editor = monaco.editor.create(container, { ...OPTIONS, model: null, ariaLabel: "Code" });
  let current: string | null = null;
  let showing = false;
  const fitText = ({ height }: { readonly height: number }) => editor.updateOptions(height >= LARGE_FROM_HEIGHT ? LARGE_TEXT : SMALL_TEXT);
  fitText(editor.getLayoutInfo());
  editor.onDidLayoutChange(fitText);
  editor.onDidChangeModelContent(() => {
    if (current !== null && !showing) {
      onEdit(current, editor.getModel()!.getValue());
    }
  });
  const [inTest, inTestClass] = [editor.createContextKey<boolean>(IN_TEST!, false), editor.createContextKey<boolean>(IN_TEST_CLASS!, false)];
  let tests: ReturnType<typeof testsIn> = [];
  const noticeTest = () => {
    const { test, testClass } = testsAt(tests, editor.getPosition()?.lineNumber ?? 0);
    inTest.set(test !== null);
    inTestClass.set(testClass !== null);
  };
  const readTests = () => {
    tests = current?.endsWith(".cs") ? testsIn(editor.getModel()!.getValue()) : [];
    noticeTest();
  };
  editor.onDidChangeModelContent(readTests);
  editor.onDidChangeCursorPosition(({ position }) => {
    onCursor(position.lineNumber, position.column);
    noticeTest();
  });
  const tabFocus = monaco.editor.EditorOption.tabFocusMode;
  onTabKey(editor.getOption(tabFocus));
  editor.onDidChangeConfiguration((event) => {
    if (event.hasChanged(tabFocus)) {
      onTabKey(editor.getOption(tabFocus));
    }
  });
  // Studio saves every change by itself. Without this, the browser would offer to save the web page.
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {});
  const keepView = () => {
    if (current !== null) {
      views.set(current, editor.saveViewState());
    }
  };
  return {
    show(path, text) {
      showing = true;
      const model = modelOf(path, text);
      if (path !== current) {
        keepView();
        editor.setModel(model);
        // C# has the compiler's suggestions. The other languages get the words that are already in the file.
        editor.updateOptions({ wordBasedSuggestions: path.endsWith(".cs") ? "off" : "currentDocument" });
        editor.restoreViewState(views.get(path) ?? null);
        current = path;
        const { lineNumber, column } = editor.getPosition()!; // Monaco does not report the cursor of another file by itself.
        onCursor(lineNumber, column);
        readTests();
      }
      showing = false;
    },
    goTo(line, column) {
      const before = editor.getPosition();
      editor.setPosition({ lineNumber: line, column });
      // The whole word, because in a long line it may be beyond the right edge.
      const name = new monaco.Range(line, column, line, editor.getModel()?.getWordAtPosition({ lineNumber: line, column })?.endColumn ?? column);
      if (before?.lineNumber === line) {
        editor.revealRangeInCenterIfOutsideViewport(name); // Back in a file that still looks the way the player left it.
      } else {
        editor.revealRangeInCenter(name);
      }
      editor.focus();
    },
    focus: () => editor.focus(),
    dispose() {
      keepView();
      editor.dispose();
    },
  };
}

/** Shows two texts next to each other. The player cannot edit here. */
export function createComparison(container: HTMLElement, path: string, before: string, after: string): { dispose(): void } {
  // An element of its own, because the previous comparison may still be finishing in the same container.
  const element = document.createElement("div");
  element.style.height = "100%";
  container.replaceChildren(element);
  const comparison = monaco.editor.createDiffEditor(element, {
    ...OPTIONS, readOnly: true, originalEditable: false, renderSideBySide: true, useInlineViewWhenSpaceIsLimited: false, renderOverviewRuler: false,
  });
  const original = monaco.editor.createModel(before, languageOf(path));
  const modified = monaco.editor.createModel(after, languageOf(path));
  comparison.setModel({ original, modified });
  let ready = false;
  let left = false;
  const dispose = () => {
    comparison.dispose();
    original.dispose();
    modified.dispose();
  };
  comparison.onDidUpdateDiff(() => {
    if (left) {
      dispose();
    } else if (!ready) {
      comparison.revealFirstDiff();
    }
    ready = true;
  });
  return {
    dispose() {
      left = true;
      if (ready) {
        dispose(); // Otherwise Monaco reports an error, because it is still comparing.
      }
    },
  };
}

/** Answers from the compilers, about a place in one of the bank's files. All but `describeName` know only C#. */
export interface CodeHelp {
  complete(path: string, line: number, column: number): Promise<readonly Completion[]>;
  describeCall(path: string, line: number, column: number): Promise<CallDescription | null>;
  /** Where a name comes from, with the text of that file. */
  findDefinition(path: string, line: number, column: number): Promise<(CodePlace & { readonly text: string }) | null>;
  /** What the name under the mouse is, and its type. */
  describeName(path: string, line: number, column: number): Promise<NameDescription | null>;
  /** Shows what belongs to the name at the cursor. Returns a text for the player if there is nothing to show. */
  search(what: CodeSearch, path: string, line: number, column: number): Promise<string | null>;
  /** Opens another file at a place in it. */
  open(path: string, line: number, column: number): void;
}

const KINDS: Record<Completion["kind"], monaco.languages.CompletionItemKind> = {
  type: monaco.languages.CompletionItemKind.Class,
  method: monaco.languages.CompletionItemKind.Method,
  property: monaco.languages.CompletionItemKind.Property,
  variable: monaco.languages.CompletionItemKind.Variable,
  keyword: monaco.languages.CompletionItemKind.Keyword,
};

/** In the menu of a right click, below "Go to Definition". The keys are the ones that C# programmers know. */
const SEARCHES: readonly { readonly what: CodeSearch; readonly label: string; readonly key: number }[] = [
  { what: "implementations", label: "Go to Implementation", key: monaco.KeyMod.CtrlCmd | monaco.KeyCode.F12 },
  { what: "bases", label: "Go to Base or Interface", key: monaco.KeyMod.Alt | monaco.KeyCode.Home },
  { what: "references", label: "Find All References", key: monaco.KeyMod.Shift | monaco.KeyCode.F12 },
];

// In a browser, Monaco also gives this key to "Go to Definition", and the menu would show it there instead of F12.
monaco.editor.addKeybindingRule({ keybinding: monaco.KeyMod.CtrlCmd | monaco.KeyCode.F12, command: "-editor.action.revealDefinition" });

/** Monaco reads the text of a hover as Markdown. */
const asPlainText = (text: string) => ({ value: text.replaceAll(/[\\`*_{}[\]()<>#+\-.!|~&]/g, "\\$&") });

/**
 * Suggests names while the player types C#, shows the parameters of a call, goes to definitions, says what the name
 * under the mouse is, and searches for what belongs to a name. Returns how to stop.
 */
export function offerCodeHelp({ complete, describeCall, findDefinition, describeName, search, open }: CodeHelp): () => void {
  const completion = monaco.languages.registerCompletionItemProvider("csharp", {
    triggerCharacters: ["."],
    async provideCompletionItems(model, position) {
      const found = await complete(pathOf(model), position.lineNumber, position.column);
      const word = model.getWordAtPosition(position);
      const insert = new monaco.Range(position.lineNumber, model.getWordUntilPosition(position).startColumn, position.lineNumber, position.column);
      const range = { insert, replace: insert.setEndPosition(position.lineNumber, Math.max(position.column, word?.endColumn ?? 0)) };
      return {
        suggestions: found.map(({ name, kind, signature, documentation, outdated }, index) => ({
          label: { label: name, description: kind },
          kind: KINDS[kind],
          insertText: name,
          sortText: String(index).padStart(5, "0"), // The compiler's order: variables first, and what every value has last.
          ...(kind !== "keyword" && { detail: signature }),
          ...(documentation && { documentation: asPlainText(documentation) }),
          ...(outdated && { tags: [monaco.languages.CompletionItemTag.Deprecated] }), // Crossed out in the list.
          range,
        })),
      };
    },
  });
  const call = monaco.languages.registerSignatureHelpProvider("csharp", {
    signatureHelpTriggerCharacters: ["(", ","],
    signatureHelpRetriggerCharacters: [")"],
    async provideSignatureHelp(model, position) {
      const found = await describeCall(pathOf(model), position.lineNumber, position.column);
      return found && {
        value: {
          signatures: found.signatures.map(({ label, parameters }) => ({ label, parameters: parameters.map((parameter) => ({ label: parameter })) })),
          activeSignature: found.active,
          activeParameter: found.parameter,
        },
        dispose() {},
      };
    },
  });
  const definition = monaco.languages.registerDefinitionProvider("csharp", {
    async provideDefinition(model, position) {
      const place = await findDefinition(pathOf(model), position.lineNumber, position.column);
      // Monaco shows a few lines of the other file before the player goes there, so it needs that file's text.
      return place && { uri: modelOf(place.file, place.text).uri, range: new monaco.Range(place.line, place.column, place.line, place.endColumn) };
    },
  });
  const hovers = ["csharp", "typescript"].map((language) => monaco.languages.registerHoverProvider(language, {
    async provideHover(model, { lineNumber, column }) {
      if (model.uri.scheme !== "bank") {
        return null; // The two texts of a comparison are not the files as they are now.
      }
      const name = await describeName(pathOf(model), lineNumber, column);
      return name && {
        range: new monaco.Range(lineNumber, name.column, lineNumber, name.endColumn),
        contents: [{ value: `\`\`\`${language}\n${name.signature}\n\`\`\`` }, ...name.documentation ? [asPlainText(name.documentation)] : []],
      };
    },
  }));
  const searches = SEARCHES.map(({ what, label, key }, index) => monaco.editor.addEditorAction({
    id: `lanternworks.${what}`, label, keybindings: [key], contextMenuGroupId: "navigation", contextMenuOrder: 1.2 + index / 10,
    precondition: "editorLangId == csharp && !editorReadonly", // The two texts of a comparison are not the files as they are now.
    async run(editor) {
      const [model, position] = [editor.getModel()!, editor.getPosition()!];
      const text = await search(what, pathOf(model), position.lineNumber, position.column);
      if (text !== null && editor.getModel() === model) {
        MessageController.get(editor).showMessage(text, position);
      }
    },
  }));
  const opener = monaco.editor.registerEditorOpener({
    openCodeEditor(_from, { scheme, path }, selection) {
      if (scheme !== "bank") {
        return false;
      }
      const at = selection && ("lineNumber" in selection ? selection : { lineNumber: selection.startLineNumber, column: selection.startColumn });
      open(path.slice(1), at?.lineNumber ?? 1, at?.column ?? 1);
      return true;
    },
  });
  return () => {
    for (const offered of [completion, call, definition, ...hovers, ...searches, opener]) {
      offered.dispose();
    }
  };
}

/** Underlines the mistakes in every open file. */
export function showProblems(diagnostics: readonly Diagnostic[]): void {
  for (const model of monaco.editor.getModels().filter(({ uri }) => uri.scheme === "bank")) {
    const markers = diagnostics.filter(({ file }) => `/${file}` === model.uri.path).map(({ line, column, severity, code, message }) => {
      const lineNumber = Math.min(line, model.getLineCount());
      const word = model.getWordAtPosition({ lineNumber, column: Math.min(column, model.getLineMaxColumn(lineNumber)) });
      return {
        startLineNumber: lineNumber, startColumn: column, endLineNumber: lineNumber, endColumn: Math.max(column + 1, word?.endColumn ?? 0),
        severity: severity === "error" ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning, message, code,
      };
    });
    monaco.editor.setModelMarkers(model, "compiler", markers);
  }
}
