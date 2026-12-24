import { type RefObject, useEffect, useEffectEvent } from "react";
import { useGameState } from "../shared/hooks.ts";

const TEXT_FIELDS = "input, textarea, select, [contenteditable], [role='textbox']";
const CONTROLS = `${TEXT_FIELDS}, button, a[href], summary`;

/** Whether a key press goes to a control, such as a text field or a focused button, and not to the scene. */
export function belongsToControl({ target }: KeyboardEvent, only: "any" | "text" = "any"): boolean {
  return target instanceof Element && target.closest(only === "text" ? TEXT_FIELDS : CONTROLS) !== null;
}

export const isGoOnKey = ({ key }: KeyboardEvent): boolean => key === "Enter" || key === " ";

/** Hears keys while the component is on the screen and the game is not paused. Return true for a key that you used. */
export function useKeys(onKey: (event: KeyboardEvent) => boolean): void {
  const paused = useGameState((state) => state.clock.paused);
  const handle = useEffectEvent((event: KeyboardEvent) => {
    if (!event.ctrlKey && !event.altKey && !event.metaKey && onKey(event)) {
      event.preventDefault();
    }
  });
  useEffect(() => {
    if (paused) {
      return;
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [paused]);
}

/** Gives an element the focus when it appears, and again after a pause, which takes the focus away. */
export function useFocus(element: RefObject<HTMLElement | null>): void {
  const paused = useGameState((state) => state.clock.paused);
  useEffect(() => {
    if (!paused) {
      element.current?.focus({ preventScroll: true });
    }
  }, [paused, element]);
}

/** Gives the mouse back if walking has captured it. */
export function useFreeMouse(): void {
  useEffect(() => document.exitPointerLock(), []);
}
