// The menu of a right-click in Fenestra (PC-10). Every application fills it through src/shared/context-menu.ts. The real
// browser's own menu stays in reach: Shift with a right-click always shows it, and an entry lets the next one through.

import {
  type KeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
} from "react";
import { type ContextMenu, ContextMenuContext, type MenuEntry, type MenuItem, tidyItems } from "../../shared/context-menu.ts";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { searchTheWeb } from "../../shared/web-search.ts";
import css from "./ContextMenu.module.css";
import { placeMenu, visiblePart } from "./place-menu.ts";
import { clickedText, textItems } from "./text-items.ts";

/** Real time, because it is about the player's own browser and not about the day in the story. */
const HINT_STAYS_MS = 10_000;

interface Opened {
  readonly items: readonly (MenuEntry | "line")[];
  readonly x: number;
  readonly y: number;
  readonly byKeyboard: boolean;
  /** What had the focus before, and gets it back. */
  readonly before: Element | null;
}

/** Goes to another entry. The arrow keys work, but Tab and the first letter of an entry do as well. */
function nextEntry(entries: readonly HTMLElement[], { key, shiftKey, ctrlKey, altKey, metaKey }: KeyboardEvent): HTMLElement | undefined {
  const at = entries.indexOf(document.activeElement as HTMLElement);
  if (key === "ArrowDown" || (key === "Tab" && !shiftKey)) {
    return entries[(at + 1) % entries.length];
  }
  if (key === "ArrowUp" || key === "Tab") {
    return entries[(Math.max(at, 0) + entries.length - 1) % entries.length];
  }
  if (key === "Home" || key === "End") {
    return entries.at(key === "Home" ? 0 : -1);
  }
  return key.length === 1 && key !== " " && !ctrlKey && !altKey && !metaKey
    ? [...entries.slice(at + 1), ...entries.slice(0, at + 1)].find(({ textContent }) => textContent.toLowerCase().startsWith(key.toLowerCase()))
    : undefined;
}

function Menu({ opened, onClose }: { readonly opened: Opened; readonly onClose: (giveFocusBack: boolean) => void }) {
  const element = useRef<HTMLDivElement>(null);
  const [asked, setAsked] = useState<MenuEntry | null>(null);
  const { x, y, byKeyboard } = opened;
  const question = asked?.ask;
  const entriesOf = () => [...element.current!.querySelectorAll<HTMLButtonElement>("button:enabled")];

  // Again for the question, because that has another size.
  useLayoutEffect(() => {
    const menu = element.current!;
    const monitor = menu.offsetParent!.getBoundingClientRect();
    const room = visiblePart(monitor, { width: innerWidth, height: innerHeight });
    menu.style.maxWidth = `${room.right - room.left}px`;
    menu.style.maxHeight = `${room.bottom - room.top}px`;
    const { left, top } = placeMenu({ x, y }, menu.getBoundingClientRect(), room);
    menu.style.left = `${left - monitor.left}px`;
    menu.style.top = `${top - monitor.top}px`;
    // The answer that changes nothing is the last one.
    (byKeyboard ? entriesOf().at(asked ? -1 : 0) ?? menu : menu).focus({ preventScroll: true });
  }, [x, y, byKeyboard, asked]);

  // A press of the mouse anywhere else closes the menu, and so does everything that moves what is below it.
  useEffect(() => {
    const isOutside = ({ target }: Event) => !(target instanceof Node && element.current?.contains(target));
    const closeOutside = (event: Event) => isOutside(event) && onClose(false);
    const close = () => onClose(false);
    addEventListener("pointerdown", closeOutside, true);
    addEventListener("wheel", closeOutside, { capture: true, passive: true });
    addEventListener("resize", close);
    return () => {
      removeEventListener("pointerdown", closeOutside, true);
      removeEventListener("wheel", closeOutside, true);
      removeEventListener("resize", close);
    };
  }, [onClose]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      onClose(true);
    } else {
      const next = nextEntry(entriesOf(), event);
      if (!next) {
        return;
      }
      next.focus();
    }
    event.preventDefault();
    event.stopPropagation();
  };
  const button = (label: string, run: () => void, { keys, disabled }: Partial<MenuEntry> = {}) => (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={disabled}
      aria-keyshortcuts={keys?.replace("Ctrl", "Control").replace("Del", "Delete")}
      onPointerMove={(event) => event.currentTarget.focus({ preventScroll: true })}
      onClick={({ detail }) => (!question || detail < 2) && run()} // A double click on "Delete" is no answer.
    >
      <span>{label}</span>
      {keys && <kbd aria-hidden="true">{keys}</kbd>}
    </button>
  );
  const choose = ({ run }: MenuEntry) => () => {
    onClose(true);
    run();
  };
  return (
    <div
      ref={element}
      className={css.menu}
      role="menu"
      aria-label={question ? question.question : "What you can do here"}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onMouseDown={(event) => event.preventDefault()} // The text that is selected below stays selected.
      onPointerLeave={() => element.current!.focus({ preventScroll: true })}
      onBlur={({ relatedTarget }) => element.current?.contains(relatedTarget) || onClose(false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {question && asked
        ? <><p>{question.question}</p>{button(question.yes, choose(asked))}{button(question.no, () => onClose(true))}</>
        : opened.items.map((item, index) => item === "line"
          ? <div key={index} className={css.line} role="separator" />
          : <div key={index} role="none">{button(item.label, item.ask ? () => setAsked(item) : choose(item), item)}</div>)}
    </div>
  );
}

/** Chrome calls the keyboard a mouse without a button. Ctrl with a click is the right-click of a Mac, and a long touch has no button either. */
const isByKeyboard = ({ button, ctrlKey, nativeEvent }: ReactMouseEvent) =>
  button !== 2 && !ctrlKey && !/^(?:touch|pen)$/.test((nativeEvent as Partial<PointerEvent>).pointerType ?? "");

/** The place of a menu that the keyboard opens: at the element with the focus. In a text, the browser knows where the cursor is. */
function placeOfFocus({ clientX, clientY }: ReactMouseEvent, target: Element, isText: boolean): { readonly x: number; readonly y: number } {
  const { left, top, width, height } = target.getBoundingClientRect();
  return isText && (clientX || clientY) ? { x: clientX, y: clientY } : { x: left + Math.min(width / 2, 24), y: top + Math.min(height * 0.8, 48) };
}

/** Everything on the monitor that has right-click menus. */
export function ContextMenus({ className, children }: { readonly className?: string | undefined; readonly children: ReactNode }) {
  const game = useGame();
  const screen = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [hint, setHint] = useState<{ readonly text: string } | null>(null);
  const [browserNext, setBrowserNext] = useState(false);
  const paused = useGameState(({ clock }) => clock.paused);
  const front = useGameState(({ computer }) => computer.openTool);

  // Another window came to the front, or the game stopped. When the monitor is gone, so is this whole component.
  useEffect(() => setOpened(null), [paused, front]);
  useEffect(() => {
    const timer = hint && setTimeout(() => {
      setHint(null);
      setBrowserNext(false);
    }, HINT_STAYS_MS);
    return () => clearTimeout(timer ?? undefined);
  }, [hint]);

  // Before anything on the monitor hears of the click, the code editor included. Then nobody stops the browser.
  useEffect(() => {
    const element = screen.current!;
    const letThrough = (event: MouseEvent) => {
      if (browserNext || (event.shiftKey && (event.button === 2 || event.ctrlKey))) {
        event.stopPropagation();
        setOpened(null);
        setHint(null);
        setBrowserNext(false);
      }
    };
    element.addEventListener("contextmenu", letThrough, true);
    return () => element.removeEventListener("contextmenu", letThrough, true);
  }, [browserNext]);

  const say = useCallback((text: string) => setHint({ text }), []);
  const letBrowserNext = useCallback(() => {
    setBrowserNext(true);
    say("Right-click once more for your browser's own menu. Shift with a right-click always opens it.");
  }, [say]);
  const open = useCallback<ContextMenu["open"]>((at, items, field) => {
    const last: MenuItem = { label: "Browser's own menu", run: letBrowserNext };
    const show = (place: Pick<Opened, "x" | "y" | "byKeyboard">, text: readonly MenuItem[]) => {
      const entries = tidyItems([...text, "line", ...items]);
      const nothing: MenuItem = { label: "Copy", keys: "Ctrl+C", disabled: true, run: () => {} };
      setHint(null);
      setBrowserNext(false);
      setOpened({ ...place, items: tidyItems([...entries.length > 0 ? entries : [nothing], "line", last]), before: document.activeElement });
    };
    const search = (text: string) => searchTheWeb(game, text);
    if (!("nativeEvent" in at)) {
      show({ x: at.x, y: at.y, byKeyboard: false }, textItems({ field: null, pasteInto: null, selected: at.selected }, say, search));
    } else if (!at.isDefaultPrevented()) {
      at.preventDefault();
      const byKeyboard = isByKeyboard(at);
      const target = at.target as Element;
      const mouse = byKeyboard ? null : { x: at.clientX, y: at.clientY };
      const text = clickedText(target, mouse, field);
      show({ ...mouse ?? placeOfFocus(at, target, text.field !== null), byKeyboard }, textItems(text, say, search));
    }
  }, [game, say, letBrowserNext]);

  const close = useCallback((giveFocusBack: boolean) => {
    setOpened(null);
    if (giveFocusBack && opened?.before instanceof HTMLElement) {
      opened.before.focus({ preventScroll: true });
    }
  }, [opened]);

  const menu = useMemo(() => ({ open, say, letBrowserNext, browserNext }), [open, say, letBrowserNext, browserNext]);
  return (
    <ContextMenuContext value={menu}>
      <div ref={screen} className={className} onContextMenu={(event) => open(event, [])}
        onKeyDown={(event) => {
          // Some browsers never send contextmenu from the keyboard. Let Monaco handle its own keys first.
          if (event.defaultPrevented || event.nativeEvent.isComposing || paused || opened || browserNext) return;
          if (event.key !== "ContextMenu" && !(event.key === "F10" && event.shiftKey)) return;
          if (event.altKey || event.ctrlKey || event.metaKey || !(event.target instanceof Element) || event.target.closest(".monaco-editor")) return;
          event.preventDefault();
          if (!event.repeat) event.target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
        }}
      >
        {children}
        {opened && <Menu opened={opened} onClose={close} />}
        <p className={hint ? css.hint : css.noHint} role="status">{hint?.text}</p>
      </div>
    </ContextMenuContext>
  );
}
