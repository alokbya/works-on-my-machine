// Keeps the save in IndexedDB, the browser's own database. One record holds the whole save, so a save is never half
// written.

import type { SaveStorage } from "./save.ts";

const DATABASE = "works-on-my-machine";
const STORE = "saves";
const KEY = "current";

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

export function createBrowserStorage(): SaveStorage {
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
    load: () => run<unknown>("readonly", (store) => store.get(KEY)),
    store: async (save) => {
      await run("readwrite", (store) => store.put(save, KEY));
    },
    clear: () => run("readwrite", (store) => store.delete(KEY)),
  };
}
