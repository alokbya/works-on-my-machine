// Stops the player's code when it runs for too long. compiler/stop-endless-code.ts adds the calls.

/** The game stands still for this long at worst, in a browser where the frame shares the game's thread. */
const LONGEST_RUN_MS = 1000;
/** No page of the bank comes near this. It keeps an endless loop from filling the memory in the meantime. */
const MOST_STEPS = 1_000_000;

let steps = 0;
let startedAt = 0;
/** React tries a failed page a second time. The second error must still name the line of the loop. */
let stopped: Error | null = null;

// The browser delivers this message when the current piece of work is done, and then the count starts again.
const workDone = new MessageChannel();
workDone.port1.onmessage = () => {
  steps = 0;
  stopped = null;
};

const now = performance.now.bind(performance);

export function stillRunning(): void {
  steps++;
  if (steps === 1) {
    startedAt = now();
    workDone.port2.postMessage(null);
  }
  if (!stopped && (steps > MOST_STEPS || (steps % 16 === 0 && now() - startedAt > LONGEST_RUN_MS))) {
    stopped = new Error("this code ran for too long. Is there an endless loop?");
    stopped.name = "Stopped";
  }
  if (stopped) {
    throw stopped; // Everything else in this piece of work ends here, too.
  }
}
