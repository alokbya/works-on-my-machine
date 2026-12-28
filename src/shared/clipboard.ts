/** For a menu with "Paste". The keys need no permission, because the browser sees that the player pressed them. */
export const PASTE_REFUSED = "Your browser did not let the game read the clipboard. Ctrl+V works without asking.";

/**
 * Puts text on the player's real clipboard. Older browsers and embedded pages refuse the first way. Then the browser copies
 * what `element` shows, or without an element, exactly the text.
 */
export async function copyText(text: string, element?: HTMLElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    if (element) {
      getSelection()?.selectAllChildren(element);
    } else {
      addEventListener("copy", (event) => {
        event.clipboardData?.setData("text/plain", text);
        event.preventDefault();
        event.stopPropagation();
      }, { capture: true, once: true });
    }
    document.execCommand("copy");
  }
}
