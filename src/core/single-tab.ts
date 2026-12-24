/**
 * Resolves when no other tab has the game open. Two tabs would overwrite each other's save.
 * The browser frees the lock when the other tab closes or reloads, and then this tab continues by itself.
 */
export function waitForOtherTabs(onWaiting: () => void): Promise<void> {
  if (!navigator.locks) {
    return Promise.resolve(); // Only on hosts without https, where browsers leave this feature out.
  }
  return new Promise((resolve) => {
    const timer = setTimeout(onWaiting, 500);
    void navigator.locks.request("works-on-my-machine", () => {
      clearTimeout(timer);
      resolve();
      return new Promise(() => {}); // Keeps the lock until this tab goes away.
    });
  });
}
