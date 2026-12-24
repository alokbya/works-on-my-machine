// Makes sure that the frame hears every error in the player's code.
//
// The sandboxed frame has no origin, so for the browser its own script comes from a foreign site, and errors from
// foreign scripts are hidden: they arrive as "Script error.", without a line, and failed promises do not arrive at all.
// Code that starts from text in a timer counts as the page's own, and so does everything that this code starts.

const START = "__startedFromText";

/** Runs JavaScript from text, outside any function. Errors in it, also later ones, keep their message and lines. */
export const evaluator = new Promise<(code: string) => unknown>((resolve) => {
  Object.assign(window, { [START]: resolve });
  window.setTimeout(`${START}((code) => (0, eval)(code)); delete window.${START};`);
});

let hear: (error: unknown) => void = () => {};

/** Calls back for errors in clicks, timers and promises. */
export function listenToErrors(onError: (error: unknown) => void): void {
  hear = onError;
  // The game shows the error, so the browser's own console stays quiet.
  addEventListener("error", (event) => {
    event.preventDefault();
    onError(event.error ?? event.message);
  });
  addEventListener("unhandledrejection", (event) => {
    event.preventDefault();
    onError(event.reason);
  });
}

// React passes errors in clicks to this function. It looks the function up when it loads, so this file must come first.
window.reportError = (error) => hear(error);
