// What the 3D scene tells the page on top of it: which keys do something right now, and whether the mouse is caught.

export interface Prompt {
  /** The key as the player sees it, or null for a plain message. */
  readonly key: string | null;
  readonly label: string;
  readonly run?: () => void;
}

export interface HudState {
  readonly prompts: readonly Prompt[];
  /** Whether the browser hides the mouse and gives every movement to the game. */
  readonly mouseCaught: boolean;
  /** Goes up when the view jumps to another place. The page then fades in from black. */
  readonly cuts: number;
}

const isSame = (one: readonly Prompt[], other: readonly Prompt[]): boolean =>
  one.length === other.length && one.every((prompt, index) => prompt.key === other[index]!.key && prompt.label === other[index]!.label);

export class Hud {
  #state: HudState = { prompts: [], mouseCaught: false, cuts: 0 };
  readonly #listeners = new Set<() => void>();
  /** Points to the player's desk. The scene moves it with every picture, so it does not go through React. */
  marker: HTMLElement | null = null;

  readonly getState = (): HudState => this.#state;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  set(change: Partial<HudState>): void {
    const before = this.#state;
    const next = { ...before, ...change };
    // The scene sends its prompts with every picture. The page only hears about a visible difference.
    if (next.mouseCaught !== before.mouseCaught || next.cuts !== before.cuts || !isSame(next.prompts, before.prompts)) {
      this.#state = next;
      this.#listeners.forEach((listener) => listener());
    }
  }

  press(key: string): boolean {
    const prompt = this.#state.prompts.find((one) => one.key === key);
    prompt?.run?.();
    return prompt !== undefined;
  }
}
