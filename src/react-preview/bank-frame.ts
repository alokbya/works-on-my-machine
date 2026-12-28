// Opens a sandboxed frame inside an element of the game's page, draws the bank's pages in it, and closes it when the
// player's code does not come back.

import type { PageData, RenderedPage, SourceFiles } from "../shared/computer.ts";
import type { MenuPlace } from "../shared/context-menu.ts";
import { ask } from "./compiler/client.ts";
import { describeThrown } from "./crash.ts";
import { type CompiledPage, isFromFrame, type ToFrame } from "./frame/messages.ts";

const PING_EVERY_MS = 500;
/** So many pings without an answer mean that the frame is stuck, and the game closes it. */
const PINGS_BEFORE_GIVING_UP = 8;
/** A frame that the game closes for another reason, such as a visit to another page, may be stuck from here on. */
const PINGS_BEFORE_SUSPICION = 3;
const LOADING_TAKES_AT_MOST_MS = 30_000;

/**
 * Chrome puts all of these frames into one process, apart from the game. While a stuck frame keeps that process busy, a
 * new frame would wait there for ever, and also keep the process alive. Chrome ends the process 8 to 10 seconds after
 * its last frame is gone, so new frames wait until then.
 */
const STUCK_PROCESS_ENDS_AFTER_MS = 12_000;
let framesWorkAgainAt = 0;

async function untilFramesWork(): Promise<void> {
  for (let wait = framesWorkAgainAt - Date.now(); wait > 0; wait = framesWorkAgainAt - Date.now()) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

export interface BankFrame {
  /** Compiles and draws a page. The page before it stays on the screen until then. */
  draw(files: SourceFiles, view: string, data: PageData): Promise<RenderedPage>;
  /** Whether the next right-click in the page opens the browser's own menu. */
  setBrowserNext(browserNext: boolean): void;
  close(): void;
}

export interface BankFrameEvents {
  /** The player clicked a link inside the page. */
  onNavigate(path: string): void;
  /** The page crashed or got stuck after it was drawn, such as in a click. */
  onError(message: string): void;
  /** The player right-clicked in the page. */
  onRightClick(place: MenuPlace): void;
}

export function openBankFrame(parent: HTMLElement, title: string, events: BankFrameEvents): BankFrame {
  let closed = false;
  let element: HTMLIFrameElement;
  /** Resolves with null, or with the reason why the frame cannot draw. */
  let ready: Promise<string | null>;
  let becameReady: (problem: string | null) => void;
  let unansweredPings = 0;
  let pinging: number | undefined;

  let lastId = 0;
  let shown: CompiledPage | undefined;
  const drawing = new Map<number, { readonly page: CompiledPage; readonly done: (page: RenderedPage) => void }>();

  const tell = (message: ToFrame) => element.contentWindow?.postMessage(message, "*");

  function open(): void {
    const opened = element = document.createElement("iframe");
    element.title = title;
    // Without allow-same-origin, the player's code cannot reach the game's page or its save. Never add it.
    element.setAttribute("sandbox", "allow-scripts");
    element.src = "./react-preview-frame.html";
    let loads = 0;
    element.addEventListener("load", () => {
      if (++loads > 1) {
        // Only the player's code can do this, for example with `location.href = "/customers"`.
        giveUp("Stopped: the page went to another address by itself. The test site can only follow links.");
      }
    });
    let loading: number | undefined;
    ready = new Promise((resolve) => {
      becameReady = (problem) => {
        clearTimeout(loading);
        resolve(problem);
      };
    });
    void untilFramesWork().then(() => {
      if (!closed && opened === element) {
        loading = window.setTimeout(() => {
          framesWorkAgainAt = Date.now() + STUCK_PROCESS_ENDS_AFTER_MS;
          shut("The page did not load. Try again in a moment.");
          open();
        }, LOADING_TAKES_AT_MOST_MS);
        parent.append(opened);
      }
    });
  }

  function shut(reason: string): void {
    if (unansweredPings >= PINGS_BEFORE_SUSPICION) {
      framesWorkAgainAt = Date.now() + STUCK_PROCESS_ENDS_AFTER_MS;
    }
    clearInterval(pinging);
    pinging = undefined;
    unansweredPings = 0;
    becameReady(reason);
    element.remove();
    for (const { done } of drawing.values()) {
      done({ text: "", error: reason });
    }
    drawing.clear();
  }

  /** Replaces the frame with an empty one. This also ends whatever its code is doing. */
  function giveUp(reason: string): void {
    if (drawing.size === 0) {
      events.onError(reason);
    }
    shut(reason);
    open();
  }

  // If the frame shares the game's thread, a stuck frame also holds up these pings, and they never pile up. So the game
  // cannot mistake its own busy moment for a stuck frame.
  function ping(): void {
    if (unansweredPings >= PINGS_BEFORE_GIVING_UP) {
      giveUp("Stopped: the page did not respond any more, so it was closed. Is there an endless loop?");
      return;
    }
    unansweredPings++;
    tell({ type: "ping" });
  }

  function hear({ source, data }: MessageEvent): void {
    if (source !== element.contentWindow || !isFromFrame(data)) {
      return;
    }
    unansweredPings = 0;
    switch (data.type) {
      case "ready":
        pinging ??= window.setInterval(ping, PING_EVERY_MS);
        becameReady(null);
        break;
      case "drawn": {
        const draw = drawing.get(data.id);
        drawing.delete(data.id);
        draw?.done({ text: data.text, error: data.thrown && describeThrown(data.thrown, draw.page.modules) });
        break;
      }
      case "crashed":
        events.onError(describeThrown(data.thrown, shown?.modules ?? {}));
        break;
      case "navigate":
        events.onNavigate(data.path);
        break;
      case "menu": {
        const { left, top } = element.getBoundingClientRect();
        events.onRightClick({ x: left + data.x, y: top + data.y, selected: data.selected });
        break;
      }
      case "key": {
        // Function keys and Escape have the same name as a key and as a code.
        const pressed = new KeyboardEvent("keydown", { key: data.key, code: data.key, bubbles: true, cancelable: true });
        if (!element.dispatchEvent(pressed)) {
          // The game used the key, such as F9 to look away from the monitor. The keys after it belong to the game, too.
          element.blur();
          window.focus();
        }
        break;
      }
    }
  }

  open();
  addEventListener("message", hear);
  return {
    async draw(files, view, data) {
      const page = await ask("compile", files, view);
      if ("error" in page) {
        return { text: "", error: page.error };
      }
      const problem = await ready;
      if (problem !== null) {
        return { text: "", error: problem };
      }
      return new Promise((done) => {
        const id = ++lastId;
        shown = page;
        drawing.set(id, { page, done });
        tell({ type: "draw", id, page, data });
      });
    },
    setBrowserNext: (browserNext) => tell({ type: "right-click", browserNext }),
    close() {
      closed = true;
      removeEventListener("message", hear);
      shut("The page was closed.");
    },
  };
}
