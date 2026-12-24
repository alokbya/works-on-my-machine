// SQLite's official browser build. The bank's database lives in one background worker, and the C# compiler gets a copy
// of it as bytes for every build.

import sqlite3InitModule, { type Database, type SqlValue as BoundValue } from "@sqlite.org/sqlite-wasm";
import type { QueryResult, SqlValue } from "../../shared/computer.ts";

export type { Database };

export async function loadSqlite() {
  const { capi, wasm, oo1 } = await sqlite3InitModule();
  return {
    create(sql: string): Database {
      const database = new oo1.DB(":memory:");
      if (sql) {
        database.exec(sql);
      }
      return database;
    },

    toBytes: (database: Database): Uint8Array => capi.sqlite3_js_db_export(database),

    fromBytes(bytes: Uint8Array): Database {
      const database = new oo1.DB(":memory:");
      const pointer = wasm.allocFromTypedArray(bytes);
      const flags = capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE;
      database.checkRc(capi.sqlite3_deserialize(database.pointer!, "main", pointer, bytes.byteLength, bytes.byteLength, flags));
      return database;
    },

    query(database: Database, sql: string, values: readonly SqlValue[] = []): QueryResult {
      const columns: string[] = [];
      const rows: SqlValue[][] = [];
      database.exec({
        sql,
        ...(values.length > 0 ? { bind: values as BoundValue[] } : {}),
        rowMode: "array",
        columnNames: columns,
        resultRows: rows as BoundValue[][],
      });
      return { columns, rows };
    },

    /** Grows with every changed row and every changed table, so that a statement that only reads can be recognized. */
    changes: (database: Database): string =>
      `${capi.sqlite3_total_changes(database.pointer!)} ${String(database.selectValue("PRAGMA schema_version"))}`,
  };
}

export type Sqlite = Awaited<ReturnType<typeof loadSqlite>>;
