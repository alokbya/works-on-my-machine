const TICK_MS = 250;
/** A longer gap means that the computer slept or the browser was busy. The story does not jump ahead for that. */
const LONGEST_TICK_MS = 1000;

/** Runs the story's clock. Time stands still while the player looks at another browser tab. */
export function runClock(game: { advance(realMs: number): void }): void {
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (!document.hidden) {
      game.advance(Math.min(now - last, LONGEST_TICK_MS));
    }
    last = now;
  }, TICK_MS);
}
