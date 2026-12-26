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
    CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
    INSERT INTO customers VALUES (1, 'Always'), (2, 'Earlier'), (3, 'Never');
    CREATE TABLE orders (customer_id INTEGER, total INTEGER);
    INSERT INTO orders VALUES (1, 10), (1, 5), (2, 7);
    CREATE TABLE transactions (customer_id INTEGER, amount_cents INTEGER, posted_at TEXT);
    INSERT INTO transactions VALUES (1, 100, '2009-04-30 12:00:00'), (1, 50, '2009-05-01 00:00:00'), (2, 70, '2009-03-31 12:00:00'),
      (1, 300, '2015-10-31 23:59:59'), (2, 900, '2015-09-30 12:00:00'), (1, 4, '2015-11-01 00:00:00');
    CREATE TABLE purchases (member_id INTEGER, amount INTEGER, bought_on TEXT);
    INSERT INTO purchases VALUES (1, 12, '2010-12-24'), (2, 8, '2010-11-30');
    CREATE TABLE loans (title TEXT, due_on TEXT);
    INSERT INTO loans VALUES ('Bridges', '2015-03-31'), ('Knots', '2015-04-01');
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

it("Heap Underflow 12066: customers without orders", () => {
  const [pairs, everybody] = readBlocks("heapunderflow.example/questions/12066", "sql");
  expect(run(pairs!)).toEqual(["Always | 15", "Earlier | 7"]);
  expect(run(everybody!)).toEqual(["Always | 15", "Earlier | 7", "Never | "]);
});

it("Heap Underflow 18340: WHERE undoes a LEFT JOIN", () => {
  const [where, on, orNull] = readBlocks("heapunderflow.example/questions/18340", "sql");
  expect(run(where!)).toEqual(["Rosa | 12"]);
  expect(run(on!)).toEqual(["Rosa | 12", "Abel | ", "Mina | "]);
  // Abel bought something in another month, and Mina nothing at all.
  expect(run(where!.replace(/WHERE.*\n/, orNull!))).toEqual(["Rosa | 12", "Mina | "]);
});

it("Heap Underflow 61977: a total for every customer, but always for October", () => {
  const [query] = readBlocks("heapunderflow.example/questions/61977", "sql");
  expect(run(query!)).toEqual(["1 | Always | 300", "2 | Earlier | 0", "3 | Never | 0"]);
});

it("Plain SQL: keeping everybody", () => {
  const address = "plainsql.example/keeping-everybody";
  const [pairs, everybody, sums] = readBlocks(address, "sql");
  for (const [query, rows] of [[pairs, 3], [everybody, 4], [sums, 3]] as const) {
    expect(run(query!)).toHaveLength(rows);
    expect(allText(address)).toContain(run(query!).join("\n"));
  }
});

it("Rows and Regrets: the people who did nothing", () => {
  const [people, report] = readBlocks("rowsandregrets.example/the-people-who-did-nothing", "sql");
  expect(run(people!)).toEqual(["4"]);
  expect(run(report!)).toEqual(["A. Moreau | 0", "B. Farrow | 0", "N. Body | 0", "L. Okafor | 0"]);
});

it("Heap Underflow 33512: the sum of nothing", () => {
  const [sum] = readBlocks("heapunderflow.example/questions/33512", "sql");
  expect(run(sum!)).toEqual(["0"]);
  expect(run("SELECT SUM(amount) IS NULL, SUM(COALESCE(amount, 0)) IS NULL FROM payments WHERE member_id = 2")).toEqual(["1 | 1"]);
});

it("The C# handbook: a query with real values", () => {
  const [query] = readBlocks("csharp-handbook.example/asking-a-database", "sql");
  expect(run(query!)).toEqual(["Bridges"]);
});

it("Northwharf: forgets customers who were active in another month", () => {
  const [query] = readBlocks("northwharf-consulting.example/insights/complete-customer-view", "sql");
  expect(run(query!)).toEqual(["Always | 100", "Never | "]);
});

it("leaves no query on the pages untested", () => {
  expect(untested("sql")).toEqual([]);
});
