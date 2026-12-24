// Holds the bank's database away from the page, so that a query that never ends does not freeze the game.

import type { QueryResult, SqlValue } from "../../shared/computer.ts";
import { type Database, loadSqlite } from "./sqlite.ts";

export type DatabaseRequest =
  /** Opens the database that later queries use. */
  | { readonly type: "open"; readonly bytes: Uint8Array }
  /** Makes a separate new database and answers with its bytes. */
  | { readonly type: "create"; readonly sql: string }
  | { readonly type: "query"; readonly sql: string; readonly values: readonly SqlValue[] };

export interface DatabaseAnswer {
  readonly result?: QueryResult;
  /** The whole database, if the request created or changed it. */
  readonly bytes?: Uint8Array;
  /** SQLite's own message. */
  readonly error?: string;
}

const loading = loadSqlite();
let database: Database | undefined;

async function answer(request: DatabaseRequest): Promise<DatabaseAnswer> {
  const sqlite = await loading;
  switch (request.type) {
    case "open":
      database?.close();
      database = sqlite.fromBytes(request.bytes);
      return {};
    case "create": {
      const created = sqlite.create(request.sql);
      const bytes = sqlite.toBytes(created);
      created.close();
      return { bytes };
    }
    case "query": {
      const before = sqlite.changes(database!);
      let outcome: DatabaseAnswer;
      try {
        outcome = { result: sqlite.query(database!, request.sql, request.values) };
      } catch (error) {
        outcome = { error: messageOf(error) };
      }
      // Several statements can change something before a later one fails.
      return sqlite.changes(database!) === before ? outcome : { ...outcome, bytes: sqlite.toBytes(database!) };
    }
  }
}

/** "SQLITE_ERROR: sqlite3 result code 1: no such column: x" → "no such column: x" */
function messageOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/^SQLITE_\w+: sqlite3 result code \d+: /, "");
}

// One request at a time: a query must not start before "open" has finished.
let queue = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<DatabaseRequest>) => {
  queue = queue.then(async () => {
    self.postMessage(await answer(data).catch((error: unknown): DatabaseAnswer => ({ error: messageOf(error) })));
  });
};
