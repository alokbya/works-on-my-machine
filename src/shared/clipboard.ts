/** Puts text on the player's real clipboard. Older browsers and embedded pages refuse the first way, and then copy what `element` shows. */
export async function copyText(text: string, element: HTMLElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    getSelection()?.selectAllChildren(element);
    document.execCommand("copy");
  }
}
