// While the phone is in the player's hands, key presses reach only the phone. Its buttons and sliders work as usual.

interface PhoneKeys {
  /** The space bar. Holding it down counts as one press. */
  readonly onPress: () => void;
  /** The Escape key. */
  readonly onClose: () => void;
}

const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches("input:not([type=range]), textarea, select"));

/** Listens until the returned function is called. The browser's own shortcuts keep working. */
export function listenToKeys(phone: HTMLElement, { onPress, onClose }: PhoneKeys): () => void {
  /** Keys that went down here. Any other key was already held when the phone came out, so others must hear it go up. */
  const down = new Set<string>();

  function onKeyDown(event: KeyboardEvent): void {
    if (isTextField(event.target)) {
      return;
    }
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (!event.repeat) {
      down.add(event.code);
    }
    if (event.code === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.code === "Space" && !isPhoneButton(event.target)) {
      // Without this, the space bar would also press the last button that was clicked, such as "Continue".
      event.preventDefault();
      if (!event.repeat) {
        onPress();
      }
    }
  }

  function onKeyUp(event: KeyboardEvent): void {
    if (!down.delete(event.code)) {
      return;
    }
    event.stopPropagation();
    if (event.code === "Space" && !isPhoneButton(event.target)) {
      event.preventDefault();
    }
  }

  const isPhoneButton = (target: EventTarget | null) => target instanceof HTMLButtonElement && phone.contains(target);

  // On the way down to the page, before any other part hears the key.
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  return () => {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
  };
}
