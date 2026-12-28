// Runs inside the sandboxed frame, apart from the game. tooling/vite-plugins.ts builds this file as one script.
// The frame can only talk to the game with postMessage.

import { evaluator, listenToErrors } from "./errors.ts"; // Must stay in front of React.
import React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import * as jsxRuntime from "react/jsx-runtime";
import type { PageData } from "../../shared/computer.ts";
import { stillRunning } from "./guard.ts";
import { lockDown } from "./lock-down.ts";
import { type CompiledPage, type FromFrame, GAME_KEYS, GUARD, type Thrown, type ToFrame } from "./messages.ts";

const game = parent;
const tell = (message: FromFrame) => game.postMessage(message, "*");

let drawing = false;
let thrownWhileDrawing: Thrown | null = null;
/** The view and data on the screen, as text. */
let shown = "";

function crashed(error: unknown, componentStack = ""): void {
  const thrown: Thrown = error instanceof Error
    ? { message: String(error), stack: error.stack ?? "", componentStack }
    : { message: `Uncaught ${String(error)}`, stack: "", componentStack };
  if (drawing) {
    thrownWhileDrawing ??= thrown;
  } else {
    tell({ type: "crashed", thrown });
  }
}

const element = document.getElementById("root")!;
const root = createRoot(element, {
  onUncaughtError: (error, { componentStack }) => crashed(error, componentStack),
});

/** Runs the page's modules the way the build tools of 2015 did: each file is a function with `require` and `exports`. */
function load({ view, modules }: CompiledPage, evaluate: (code: string) => unknown): Record<string, unknown> {
  const loaded: Record<string, { exports: Record<string, unknown> }> = {};
  const packages: Record<string, unknown> = { "react": React, "react/jsx-runtime": jsxRuntime };

  function run(name: string): Record<string, unknown> {
    const known = loaded[name];
    if (known) {
      return known.exports;
    }
    const { code, imports } = modules[name]!;
    const module = loaded[name] = { exports: {} };
    const require = (specifier: string) => {
      const file = imports[specifier];
      if (file !== undefined) {
        return run(file);
      }
      if (Object.hasOwn(packages, specifier)) {
        return packages[specifier];
      }
      throw new Error(`Cannot find module '${specifier}'`);
    };
    // The first line is ours, so the player's code starts at line 2. crash.ts counts on that.
    const start = evaluate(`(function (require, module, exports, ${GUARD}) {\n${code}\n})\n//# sourceURL=${name}`) as
      (...input: unknown[]) => void;
    start(require, module, module.exports, stillRunning);
    return module.exports;
  }

  return run(view);
}

/** The page that was on the screen may have left timers behind. On a real site they end with the page. */
function stopTimers(): void {
  const newest = window.setTimeout(() => {});
  for (let id = newest; id > Math.max(0, newest - 10_000); id--) {
    clearTimeout(id);
  }
}

function draw(id: number, page: CompiledPage, data: PageData, evaluate: (code: string) => unknown): void {
  drawing = true;
  thrownWhileDrawing = null;
  stopTimers();
  try {
    const Page = load(page, evaluate)["default"] as React.ComponentType<PageData> | undefined;
    if (!Page) {
      throw new Error(`${page.view} has no default export, so there is no component to draw.`);
    }
    // A new key starts the page from the beginning, as on a real site. The old page and the new one change places in
    // one step, so nothing flashes.
    const visit = React.createElement(React.Fragment, { key: id }, React.createElement(Page, data));
    flushSync(() => root.render(visit));
  } catch (error) {
    crashed(error);
    flushSync(() => root.render(null));
  }
  drawing = false;

  const showing = JSON.stringify([page.view, data]);
  if (showing !== shown) {
    shown = showing;
    scrollTo(0, 0);
  }
  const thrown = thrownWhileDrawing;
  tell({ type: "drawn", id, text: thrown ? "" : element.innerText, thrown });
}

lockDown();
// The bank's own pages bring their styles. This is for a page without any.
const style = document.createElement("style");
style.textContent = "body { font: 15px/1.5 Verdana, Geneva, sans-serif; }";
document.head.append(style);

listenToErrors(crashed);

// The frame cannot follow links, so the test site does.
document.addEventListener("click", (event) => {
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  const href = link?.getAttribute("href");
  if (event.defaultPrevented || !href || href.startsWith("#")) {
    return;
  }
  event.preventDefault();
  // An address such as "mailto:ruth@example.com" or another site is not a page of the bank's app.
  if (!/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) {
    tell({ type: "navigate", path: href });
  }
});

addEventListener("keydown", (event) => {
  if (GAME_KEYS.test(event.key) && !event.repeat) {
    tell({ type: "key", key: event.key });
  }
});

// The game cannot see a right-click in here, so the frame reports it. Only the frame can let the browser's own menu through.
let browserNext = false;
/** The selected text at a place. As in the rest of the game, text that is selected elsewhere does not count. */
function selectedAt(x: number, y: number): string {
  const selection = getSelection();
  const isHere = selection !== null && !selection.isCollapsed
    && [...selection.getRangeAt(0).getClientRects()].some(({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom);
  return isHere ? selection.toString() : "";
}
addEventListener("contextmenu", (event) => {
  const isForBrowser = browserNext || (event.shiftKey && (event.button === 2 || event.ctrlKey));
  browserNext = false;
  if (!isForBrowser && !event.defaultPrevented) {
    event.preventDefault();
    tell({ type: "menu", x: event.clientX, y: event.clientY, selected: selectedAt(event.clientX, event.clientY) });
  }
});

evaluator.then((evaluate) => {
  addEventListener("message", ({ source, data }: MessageEvent<ToFrame>) => {
    if (source !== game) {
      return;
    }
    switch (data.type) {
      case "draw":
        draw(data.id, data.page, data.data, evaluate);
        break;
      case "ping":
        tell({ type: "pong" });
        break;
      case "right-click":
        browserNext = data.browserNext;
    }
  });
  tell({ type: "ready" });
});
