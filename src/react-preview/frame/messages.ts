// What the game and the sandboxed frame say to each other.

import type { PageData } from "../../shared/computer.ts";

/** The name of the function that compiled code calls to ask whether it may go on. */
export const GUARD = "__stillRunning";

/** One of the bank's files as JavaScript. */
export interface PageModule {
  readonly code: string;
  /** Finds the player's own line for a line of the JavaScript. */
  readonly sourceMap: string;
  /** Which of the bank's files each import means, such as "./Columns" → "Columns.tsx". */
  readonly imports: Readonly<Record<string, string>>;
}

export interface CompiledPage {
  /** The file that draws the page. */
  readonly view: string;
  readonly modules: Readonly<Record<string, PageModule>>;
}

export type ToFrame =
  | { readonly type: "draw"; readonly id: number; readonly page: CompiledPage; readonly data: PageData }
  /** The frame answers at once, unless it is stuck. */
  | { readonly type: "ping" }
  /** Whether the next right-click opens the browser's own menu instead of the game's. */
  | { readonly type: "right-click"; readonly browserNext: boolean };

/** Something the player's code threw. The stack still has the lines of the JavaScript. */
export interface Thrown {
  readonly message: string;
  readonly stack: string;
  /** The components that were being drawn, for errors in which React itself found the mistake. */
  readonly componentStack: string;
}

export type FromFrame =
  | { readonly type: "ready" }
  | { readonly type: "pong" }
  /** The answer to "draw". `thrown` is null when the page is on the screen. */
  | { readonly type: "drawn"; readonly id: number; readonly text: string; readonly thrown: Thrown | null }
  /** Something went wrong later, such as in a click. */
  | { readonly type: "crashed"; readonly thrown: Thrown }
  | { readonly type: "navigate"; readonly path: string }
  /** A key that a page does not use, but the game might. */
  | { readonly type: "key"; readonly key: string }
  /** A right-click, counted from the corner of the frame, and the text that is selected there. The game shows its menu. */
  | { readonly type: "menu"; readonly x: number; readonly y: number; readonly selected: string };

/** The keys that go from the frame to the game. The page around a frame hears no key while the frame has the focus. */
export const GAME_KEYS = /^(?:Escape|F\d+)$/;

/** The player's code can also send messages to the game, so nothing about a message is certain. */
export function isFromFrame(data: unknown): data is FromFrame {
  const { type, id, text, path, key, thrown, x, y, selected } = Object(data) as Record<string, unknown>;
  const { message, stack, componentStack } = Object(thrown) as Record<string, unknown>;
  const isThrown = typeof message === "string" && typeof stack === "string" && typeof componentStack === "string";
  switch (type) {
    case "ready":
    case "pong":
      return true;
    case "drawn":
      return typeof id === "number" && typeof text === "string" && (thrown === null || isThrown);
    case "crashed":
      return isThrown;
    case "navigate":
      return typeof path === "string";
    case "key":
      return typeof key === "string" && GAME_KEYS.test(key);
    case "menu":
      return Number.isFinite(x) && Number.isFinite(y) && typeof selected === "string";
    default:
      return false;
  }
}
