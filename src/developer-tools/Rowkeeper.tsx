// Rowkeeper: the bank's real SQLite database. Browse the tables, and run any SQL.

import { type KeyboardEvent, useCallback, useEffect, useState } from "react";
import type { QueryResult } from "../shared/computer.ts";
import { useGame } from "../shared/hooks.ts";
import styles from "./Rowkeeper.module.css";
import { useTools } from "./tools.ts";

const MOST_ROWS = 500;

/** The query that shows a whole table. */
const everythingIn = (table: string): string => `SELECT * FROM ${table};`;

interface Table {
  readonly name: string;
  readonly rows: number;
}

type Answer =
  | { readonly kind: "rows"; readonly result: QueryResult }
  | { readonly kind: "done"; readonly text: string }
  | { readonly kind: "error"; readonly text: string };

function Rows({ result: { columns, rows } }: { readonly result: QueryResult }) {
  return (
    <table>
      <thead><tr>{columns.map((column, index) => <th key={index} scope="col">{column}</th>)}</tr></thead>
      <tbody>
        {rows.slice(0, MOST_ROWS).map((row, index) => (
          <tr key={index}>
            {row.map((cell, column) => cell === null
              ? <td key={column} className={styles.null}>NULL</td>
              : <td key={column} className={typeof cell === "number" ? styles.number : ""}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Rowkeeper() {
  const game = useGame();
  const [{ rowkeeper: { sql, table }, ready }, tools] = useTools();
  const [tables, setTables] = useState<readonly Table[]>([]);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [running, setRunning] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const { service } = tools.database;

  const readTables = useCallback(async () => {
    const { rows } = await service.query("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    const names = rows.map(([name]) => String(name));
    setTables(await Promise.all(names.map(async (name) => {
      const count = await service.query(`SELECT count(*) FROM "${name.replaceAll('"', '""')}"`);
      return { name, rows: Number(count.rows[0]?.[0]) };
    })));
  }, [service]);

  /** Runs a query. `from` is the table on the left whose rows it shows, if any. */
  const run = useCallback(async (statement: string, from: string | null) => {
    if (!statement.trim()) {
      return;
    }
    tools.updateRowkeeper({ ...tools.rowkeeperState(), table: from });
    setRunning(true);
    try {
      const result = await service.query(statement);
      if (result.columns.length > 0) {
        setAnswer({ kind: "rows", result });
      } else {
        const { rows } = await service.query("SELECT changes()");
        const changed = /^\s*(insert|update|delete|replace)\b/i.test(statement) ? Number(rows[0]?.[0]) : null;
        setAnswer({ kind: "done", text: changed === null ? "Done." : `Done. ${changed} row${changed === 1 ? "" : "s"} changed, in your copy of the database.` });
      }
    } catch (error) {
      setAnswer({ kind: "error", text: error instanceof Error ? error.message : String(error) });
    }
    game.send({ type: "database/queried", sql: statement });
    await readTables().catch(() => {});
    setRunning(false);
  }, [game, readTables, service, tools]);

  // After a reload, the same table or query is still there. Only a query that reads runs again by itself.
  useEffect(() => {
    if (ready) {
      void readTables().catch((error: unknown) => setAnswer({ kind: "error", text: String(error) }));
      const { sql: written, table: shown } = tools.rowkeeperState();
      const last = shown === null ? written : everythingIn(shown);
      if (/^\s*select\b/i.test(last)) {
        void service.query(last).then((result) => setAnswer({ kind: "rows", result }), () => {});
      }
    }
  }, [ready, readTables, service, tools]);

  const wholeTable = tables.find(({ name }) => everythingIn(name) === sql.trim())?.name ?? null;
  const runWritten = () => void run(sql, wholeTable);
  /** Shows a table. Its query is an example to start from, so it never replaces one that the player wrote. */
  const open = (name: string) => {
    if (!sql.trim() || wholeTable) {
      tools.updateRowkeeper({ sql: everythingIn(name), table: name });
    }
    void run(everythingIn(name), name);
  };
  const restore = async () => {
    setRestoring(false);
    await tools.restoreDatabase();
    await readTables();
    setAnswer({ kind: "done", text: "Your copy of the database is as it was this morning." });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      runWritten();
    }
  };

  return (
    <div className={styles.rowkeeper}>
      <nav aria-label="Tables">
        <h3>customers.db</h3>
        {tables.map(({ name, rows }) => (
          <button key={name} type="button" aria-label={`Table ${name}`} aria-pressed={name === table} onClick={() => open(name)}>
            <span>{name}</span><small>{rows}</small>
          </button>
        ))}
        {!ready && <p>Connecting…</p>}
        <div className={styles.restore}>
          {restoring ? (
            <>
              <p>Undo everything you changed in your copy?</p>
              <button type="button" onClick={() => void restore()}>Restore</button>
              <button type="button" onClick={() => setRestoring(false)}>Keep it</button>
            </>
          ) : <button type="button" disabled={!ready} onClick={() => setRestoring(true)}>Restore this morning's copy</button>}
        </div>
      </nav>
      <div className={styles.query}>
        <textarea
          aria-label="SQL"
          spellCheck={false}
          placeholder="SELECT …"
          value={sql}
          onChange={(event) => tools.updateRowkeeper({ sql: event.target.value, table })}
          onKeyDown={onKeyDown}
        />
        <div className={styles.actions}>
          <button type="button" disabled={!ready || running || !sql.trim()} onClick={runWritten}>Run query</button>
          <span>Ctrl+Enter</span>
          <p role="status">
            {running ? "Running…" : answer?.kind === "rows"
              ? `${table ?? "Your query"}: ${answer.result.rows.length} row${answer.result.rows.length === 1 ? "" : "s"}${answer.result.rows.length > MOST_ROWS ? `, showing the first ${MOST_ROWS}` : ""}`
              : ""}
          </p>
        </div>
      </div>
      <div className={styles.result}>
        {answer?.kind === "rows" && <Rows result={answer.result} />}
        {answer?.kind === "done" && <p className={styles.done}>{answer.text}</p>}
        {answer?.kind === "error" && <p role="alert" className={styles.error}><strong>SQLite says:</strong> {answer.text}</p>}
        {!answer && <p className={styles.hint}>Choose a table on the left, or write a query. This is your own copy of the test database, so you cannot break the bank.</p>}
      </div>
    </div>
  );
}
