// Opens SQLite's official browser build. The page and the compiler worker each hold their own copy of the data:
// the page owns the real database, and every build gets a fresh copy of it as bytes.

import sqlite3InitModule from "./sqlite/index.mjs";

export async function loadSqlite() {
  const sqlite3 = await sqlite3InitModule();
  const { capi, wasm, oo1 } = sqlite3;

  return {
    create(sql = "") {
      const database = new oo1.DB(":memory:");
      if (sql) {
        database.exec(sql);
      }
      return database;
    },

    toBytes(database) {
      return capi.sqlite3_js_db_export(database);
    },

    fromBytes(bytes) {
      const database = new oo1.DB(":memory:");
      const pointer = wasm.allocFromTypedArray(bytes);
      const flags = capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE;
      database.checkRc(
        capi.sqlite3_deserialize(database.pointer, "main", pointer, bytes.byteLength, bytes.byteLength, flags),
      );
      return database;
    },

    query(database, sql, values = []) {
      const columns = [];
      const rows = [];
      database.exec({
        sql,
        bind: values.length > 0 ? values : undefined,
        rowMode: "array",
        columnNames: columns,
        resultRows: rows,
      });
      return { columns, rows };
    },
  };
}
