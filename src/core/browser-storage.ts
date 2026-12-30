// Keeps the save in IndexedDB, the browser's own database. One record holds the whole save, so a save is never half
// written. A second one remembers which tickets the player has had.

import type { SaveStorage } from "./save.ts";
import type { Played } from "./todays-missions.ts";

const DATABASE = "works-on-my-machine";
const STORE = "saves";
const KEY = "current";
const ORIGINAL = "before-desk";
const PLAYED = "played";

function finished<Value>(request: IDBRequest<Value>): Promise<Value> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function open(): Promise<IDBDatabase> {
  const request = indexedDB.open(DATABASE, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  return finished(request);
}

export function createBrowserStorage(): SaveStorage & { upgrade(original: unknown, next: import("./save.ts").Save): Promise<void> } {
  let database: Promise<IDBDatabase> | undefined;

  async function run<Value>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<Value>): Promise<Value> {
    database ??= open();
    const transaction = (await database).transaction(STORE, mode);
    const result = finished(action(transaction.objectStore(STORE)));
    // Without this, the browser waits for the page before it completes the write, and a page that reloads right now
    // never answers. The last click would be lost.
    transaction.commit();
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    return result;
  }

  return {
    upgrade: async (original, next) => {
      await run("readwrite", (store) => {
        store.put(original, ORIGINAL);
        return store.put(next, KEY);
      });
    },
    load: () => run<unknown>("readonly", (store) => store.get(KEY)),
    store: async (save) => {
      await run("readwrite", (store) => store.put(save, KEY));
    },
    loadPlayed: async () => await run<Played | undefined>("readonly", (store) => store.get(PLAYED)) ?? {},
    startOver: async (played) => {
      await run("readwrite", (store) => {
        store.put(played, PLAYED);
        store.delete(ORIGINAL);
        return store.delete(KEY);
      });
    },
  };
}
