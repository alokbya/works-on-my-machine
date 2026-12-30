import { useEffect, useRef } from "react";

type Slot = "back" | "middle" | "forward";

const slotOf = (state: unknown) => (state as { slot?: Slot } | null)?.slot;
const entry = (slot: Slot) => ({ ...history.state, slot });

/** Turns the real browser's Back and Forward into callbacks while mounted. */
export function useHistoryButtons(onBack: () => void, onForward: () => void) {
  const handlers = useRef({ onBack, onForward });
  useEffect(() => {
    handlers.current = { onBack, onForward };
  });

  useEffect(() => {
    // Already set up if the page was reloaded while on the middle entry.
    let armed = slotOf(history.state) === "middle";

    // Chrome skips entries added before the user has interacted with the page,
    // so wait for a click or key press.
    const arm = () => {
      if (armed) return;
      armed = true;
      history.replaceState(entry("back"), "");
      history.pushState(entry("middle"), "");
      history.pushState(entry("forward"), "");
      history.back(); // settle on "middle"
    };

    const onPopState = (event: PopStateEvent) => {
      const slot = slotOf(event.state);
      if (slot === "back") {
        handlers.current.onBack();
        history.forward();
      } else if (slot === "forward") {
        handlers.current.onForward();
        history.back();
      }
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("pointerup", arm, true);
    window.addEventListener("keydown", arm, true);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pointerup", arm, true);
      window.removeEventListener("keydown", arm, true);
      // Step off the middle entry so the real Back button works normally again.
      if (armed && slotOf(history.state) === "middle") history.back();
    };
  }, []);
}