// What the invented web and the notebook remember. It is saved with the game.

export interface WebState {
  /** Addresses that the player has opened, for the color of links. */
  readonly visited: readonly string[];
  /** How far down each page the player has read. Clicking a link to a page starts it at the top again. */
  readonly scrolled: Readonly<Record<string, number>>;
  /** The left page of the open notebook. */
  readonly notebookPage: number;
}

export const newWebState = (): WebState => ({ visited: [], scrolled: {}, notebookPage: 0 });
