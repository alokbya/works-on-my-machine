// The bank's database, as the rest of the game sees it. Every change is saved with the game.

import type { BankDatabase, QueryResult, SqlValue } from "../../shared/computer.ts";
import type { OwnFiles } from "../../shared/parts.ts";
import type { DatabaseAnswer, DatabaseRequest } from "./worker.ts";

const FILE = "bank.sqlite";
const QUERY_LIMIT_MS = 5000;
/** The first request also waits for SQLite to download. */
const OPEN_LIMIT_MS = 60_000;

export function createDatabase(files: OwnFiles, whenReady: () => Promise<void>) {
  let worker: Worker | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  function ask(current: Worker, request: DatabaseRequest): Promise<DatabaseAnswer> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        // A query cannot be interrupted, so the worker goes. The next request opens the last saved copy again.
        current.terminate();
        worker = undefined;
        if (request.type === "query") {
          resolve({ error: `The query was still running after ${QUERY_LIMIT_MS / 1000} seconds, so Rowkeeper stopped it. Nothing was changed.` });
        } else {
          reject(new Error("The database did not open. Try again."));
        }
      }, request.type === "query" ? QUERY_LIMIT_MS : OPEN_LIMIT_MS);
      current.onmessage = ({ data }: MessageEvent<DatabaseAnswer>) => {
        clearTimeout(timer);
        resolve(data);
      };
      current.onerror = (event) => {
        clearTimeout(timer);
        worker = undefined;
        reject(new Error(event.message || "The database did not load."));
      };
      current.postMessage(request);
    });
  }

  /** Requests run one after another, because the worker answers them in order. */
  function run(request: DatabaseRequest): Promise<DatabaseAnswer> {
    const answer = queue.then(async () => {
      if (!worker) {
        const started = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
        const saved = files.read(FILE);
        if (saved) {
          await ask(started, { type: "open", bytes: saved });
        }
        worker = started;
      }
      return ask(worker, request);
    });
    queue = answer.catch(() => {});
    return answer;
  }

  /** The bytes of a new database. */
  async function create(sql: string): Promise<Uint8Array> {
    const { bytes, error } = await run({ type: "create", sql });
    if (!bytes) {
      throw new Error(error);
    }
    return bytes;
  }

  const service: BankDatabase = {
    async query(sql: string, values: readonly SqlValue[] = []): Promise<QueryResult> {
      await whenReady();
      const { result, bytes, error } = await run({ type: "query", sql, values });
      if (bytes) {
        files.write(FILE, bytes);
      }
      if (!result) {
        throw new Error(error);
      }
      return result;
    },
    async copy(): Promise<Uint8Array> {
      await whenReady();
      await queue;
      return files.read(FILE)!;
    },
  };

  return {
    service,
    create,
    /** Replaces the player's database with a new one. */
    async reset(sql: string): Promise<void> {
      const bytes = await create(sql);
      await run({ type: "open", bytes });
      files.write(FILE, bytes);
    },
  };
}
