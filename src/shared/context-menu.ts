// The menu of a right-click on the player's computer (PC-10). Each application says what fits the place under the mouse.
// Fenestra draws the menu and adds what fits every place: cut, copy, paste, a search, and the way to the browser's own menu.

import { createContext, type MouseEvent, useContext } from "react";

export interface MenuEntry {
  readonly label: string;
  /** The keys that do the same, such as "F2". */
  readonly keys?: string;
  readonly disabled?: boolean;
  /** For something that nobody can undo: the menu shows this question first, and `run` needs a second click. */
  readonly ask?: { readonly question: string; readonly yes: string; readonly no: string };
  readonly run: () => void;
}

/** "line" draws a line. False leaves an entry out, so that a list can say `isChanged && { … }`. */
export type MenuItem = MenuEntry | "line" | false | null | undefined;

/** A right-click that the page cannot see itself, such as one inside a frame. Counted from the corner of the window. */
export interface MenuPlace {
  readonly x: number;
  readonly y: number;
  /** The text that is selected there, or "". */
  readonly selected: string;
}

export type TextField = HTMLInputElement | HTMLTextAreaElement;

export interface ContextMenu {
  /**
   * Call this in `onContextMenu`. If elements lie inside each other, the innermost one that calls this wins.
   * `field` gets what the player pastes after a click next to it, as in Rash.
   */
  readonly open: (at: MouseEvent | MenuPlace, items: readonly MenuItem[], field?: TextField | null) => void;
  /** Shows one sentence at the bottom of the monitor for a few seconds, such as why something is not possible. */
  readonly say: (text: string) => void;
  /** The next right-click opens the browser's own menu. For a menu that Fenestra does not draw, such as the code editor's. */
  readonly letBrowserNext: () => void;
  /** Whether that is so now. Only a frame has to know this. */
  readonly browserNext: boolean;
}

/** Outside of Fenestra nothing happens, and the browser shows its own menu. */
export const ContextMenuContext = createContext<ContextMenu>({ open: () => {}, say: () => {}, letBrowserNext: () => {}, browserNext: false });

export const useContextMenu = (): ContextMenu => useContext(ContextMenuContext);

/** Leaves out what is false, and lines that have nothing above or below them. */
export function tidyItems(items: readonly MenuItem[]): readonly (MenuEntry | "line")[] {
  const kept = items.filter((item) => item !== false && item !== null && item !== undefined);
  return kept.filter((item, index) => item !== "line" || (index > 0 && kept[index - 1] !== "line" && kept.slice(index).some((next) => next !== "line")));
}
