// What every right-click menu can do with text: cut, copy, paste, select all, and look up what is selected.

import { copyText, PASTE_REFUSED } from "../../shared/clipboard.ts";
import type { MenuItem, TextField } from "../../shared/context-menu.ts";

export interface ClickedText {
  /** The text field under the mouse. */
  readonly field: TextField | null;
  /** The text field that gets what the player pastes. */
  readonly pasteInto: TextField | null;
  /** The selected text at the place of the click, or "". */
  readonly selected: string;
}

const TEXT_TYPES = /^(?:text|search|url|email|tel|password)?$/;

/** The text field that an element belongs to. A checkbox is none. */
export function fieldAt(element: Element): TextField | null {
  const field = element.closest<TextField>("input, textarea");
  return field && (field.tagName === "TEXTAREA" || TEXT_TYPES.test(field.type)) ? field : null;
}

const isIn = ({ left, right, top, bottom }: DOMRect, { x, y }: { readonly x: number; readonly y: number }) =>
  x >= left && x <= right && y >= top && y <= bottom;

/**
 * Selected text somewhere else on the screen does not count: nobody means that with a right-click here. The keyboard has
 * no `mouse`, and there the focused element decides.
 */
export function clickedText(target: Element, mouse: { readonly x: number; readonly y: number } | null, pasteInto?: TextField | null): ClickedText {
  const field = fieldAt(target);
  if (field) {
    return { field, pasteInto: field, selected: field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0) };
  }
  const selection = getSelection();
  const isHere = selection !== null && !selection.isCollapsed && selection.containsNode(target, true)
    && (!mouse || isIn(selection.getRangeAt(0).getBoundingClientRect(), mouse));
  return { field, pasteInto: pasteInto ?? null, selected: isHere ? selection.toString() : "" };
}

/** The browser asks the player first, or refuses. Then the keys still work, because they need no permission. */
async function pasteInto(field: TextField, say: (text: string) => void): Promise<void> {
  let text: string;
  try {
    text = await navigator.clipboard.readText();
  } catch {
    field.focus();
    say(PASTE_REFUSED);
    return;
  }
  field.focus();
  if (!text) {
    say("There is no text on the clipboard.");
  } else if (field.isConnected) {
    document.execCommand("insertText", false, text); // The only way that Ctrl+Z can still undo.
  }
}

const LONGEST_LABEL = 24;

/** The selected text as a part of a label: one line, and not too long. */
export function shortened(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > LONGEST_LABEL ? `${line.slice(0, LONGEST_LABEL - 1).trimEnd()}…` : line;
}

export function textItems({ field, pasteInto: paper, selected }: ClickedText, say: (text: string) => void, search: (text: string) => void): readonly MenuItem[] {
  const isFixed = field !== null && (field.readOnly || field.disabled);
  const inField = (command: string) => () => {
    field!.focus();
    document.execCommand(command);
  };
  return [
    field && !isFixed && { label: "Cut", keys: "Ctrl+X", disabled: !selected, run: inField("cut") },
    (field !== null || paper !== null || selected !== "") && { label: "Copy", keys: "Ctrl+C", disabled: !selected, run: field ? inField("copy") : () => void copyText(selected) },
    paper && !isFixed && { label: "Paste", keys: "Ctrl+V", run: () => void pasteInto(paper, say) },
    field && { label: "Select all", keys: "Ctrl+A", disabled: !field.value, run: () => { field.focus(); field.select(); } },
    shortened(selected) !== "" && { label: `Search the web for “${shortened(selected)}”`, run: () => search(selected) },
  ];
}
