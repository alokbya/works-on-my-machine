// Every SQL query on the pages runs in the game's own SQLite and gives what its page says.

import sqlite3InitModule, { type Database } from "@sqlite.org/sqlite-wasm";
import { beforeAll, expect, it } from "vitest";
import { allText, readBlocks, untested } from "./blocks.ts";

let database: Database;
beforeAll(async () => {
  database = new (await sqlite3InitModule()).oo1.DB();
  database.exec(`
    CREATE TABLE members (id INTEGER PRIMARY KEY, name TEXT, town TEXT, joined_on TEXT, left_on TEXT);
    INSERT INTO members VALUES (1, 'Rosa', 'Hollow Creek', '2014-05-31', NULL), (2, 'Abel', 'Hollow Creek', '2014-06-01', '2014-06-01'),
      (3, 'Mina', 'Dunmore', '2015-01-20', '2015-02-01');
    CREATE TABLE payments (id INTEGER PRIMARY KEY, member_id INTEGER, amount INTEGER);
    INSERT INTO payments VALUES (1, 1, 20), (2, 1, 25), (3, 3, 30);
    CREATE TABLE readings (taken_at TEXT, kwh INTEGER);
    INSERT INTO readings VALUES ('2014-03-31 18:00:00', 100), ('2014-04-01 00:00:00', 5), ('2014-04-29 18:00:00', 11),
      ('2014-04-30 06:00:00', 9), ('2014-04-30 18:00:00', 12), ('2014-05-01 00:00:00', 7), ('2014-05-02 06:00:00', 100);
    CREATE TABLE patients (id INTEGER PRIMARY KEY, name TEXT);
    INSERT INTO patients VALUES (4, 'A. Moreau'), (9, 'B. Farrow'), (10, 'N. Body'), (15, 'L. Okafor');
    CREATE TABLE visits (patient_id INTEGER, arrived_at TEXT, left_at TEXT);
    INSERT INTO visits VALUES (4, '2015-03-02 09:10:00', '2015-03-02 10:00:00'), (9, '2015-03-27 14:30:00', NULL),
      (10, '2015-03-01 10:00:00', '2015-03-01 10:30:00'), (15, '2015-03-05 11:00:00', '2015-03-05 11:45:00');
    CREATE TABLE accounts (id INTEGER PRIMARY KEY, nickname TEXT);
    INSERT INTO accounts VALUES (1, 'Checking'), (2, 'Boat');
  `);
});

/** The rows, with their cells separated by bars as in the tables on the pages. */
const run = (sql: string) => database.exec(sql, { returnValue: "resultRows", rowMode: "array" }).map((row) => row.map((cell) => cell ?? "").join(" | "));

it("Rows and Regrets: BETWEEN loses the last day, and the other query does not", () => {
  const address = "rowsandregrets.example/the-day-that-fell-off";
  const [between, edge, better] = readBlocks(address, "sql");
  expect(run(between!)).toEqual(["16"]);
  expect(run(better!)).toEqual(["37"]);
  expect(run(edge!)).toHaveLength(4);
  expect(allText(address)).toContain(run(edge!).join("\n"));
});

it("Rows and Regrets: the rows that crash have something in common", () => {
  const address = "rowsandregrets.example/what-do-the-broken-ones-have-in-common";
  const [together, count] = readBlocks(address, "sql");
  expect(run(together!)).toHaveLength(3);
  expect(allText(address)).toContain(run(together!).join("\n"));
  expect(run(count!)).toEqual(["1"]);
});

it("Plain SQL: asking for rows", () => {
  const address = "plainsql.example/asking-for-rows";
  const [everything, some, dates, join, counting] = readBlocks(address, "sql");
  expect(run(everything!)).toHaveLength(3);
  expect(run(some!)).toEqual(["Abel | Hollow Creek", "Rosa | Hollow Creek"]);
  expect(run(dates!)).toEqual(["2 | 2014-06-01", "3 | 2015-01-20"]);
  expect(run(join!)).toEqual(["Mina | 30", "Rosa | 20", "Rosa | 25"]);
  expect(run(counting!).sort()).toEqual(["Dunmore | 1", "Hollow Creek | 2"]);
  expect(() => run("SELECT id FROM members JOIN payments ON payments.member_id = members.id")).toThrow("ambiguous column name: id");
  expect(allText(address)).toContain("`ambiguous column name: id`");
});

it("Plain SQL: when there is nothing in it", () => {
  const [equals, isNull, isNotNull, different, coalesce] = readBlocks("plainsql.example/nothing-in-it", "sql");
  expect(run(equals!)).toEqual([]);
  expect(run(isNull!)).toEqual(["Rosa"]);
  expect(run(isNotNull!)).toEqual(["Abel", "Mina"]);
  expect(run(different!)).toEqual(["Mina"]);
  expect(run(coalesce!)).toEqual(["Rosa | still a member", "Abel | 2014-06-01", "Mina | 2015-02-01"]);
});

it("Heap Underflow 15240: the messages of the database", () => {
  const address = "heapunderflow.example/questions/15240";
  const [unquoted, quoted] = readBlocks(address, "sql");
  expect(run(quoted!)).toEqual(["1 | Checking"]);
  for (const [sql, message] of [
    [unquoted!, "no such column: Checking"],
    ["SELECT posted_on FROM accounts", "no such column: posted_on"],
    ["SELECT * FROM customer", "no such table: customer"],
    ["SELECT * FORM accounts", 'near "FORM": syntax error'],
    ["SELECT * FROM accounts WHERE", "incomplete input"],
  ] as const) {
    expect(() => run(sql)).toThrow(message);
    expect(allText(address)).toContain(`\`${message}\``);
  }
  expect(() => run('SELECT * FROM accounts WHERE nickname = "Checking"')).toThrow('no such column: "Checking"');
});

it("leaves no query on the pages untested", () => {
  expect(untested("sql")).toEqual([]);
});
