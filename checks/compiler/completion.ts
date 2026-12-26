// Checks what Studio suggests while the player types, with the real compiler. A bar | in the code marks the cursor.
// Most of this code is broken, because the player is in the middle of a word.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { SourceFiles } from "../../src/shared/computer.ts";
import { BANK } from "../bank-files.ts";
import type {} from "./main.ts";

interface Case {
  readonly name: string;
  readonly file: string;
  /** This piece of the bank's code is replaced by `by`. */
  readonly piece: string;
  readonly by: string;
  readonly has?: readonly string[];
  readonly hasNot?: readonly string[];
  /** The first suggestions, in this order. */
  readonly first?: readonly string[];
}

const closing = `return account.ClosedOn.Value.ToString("MMM d, yyyy");`;
const filter = "t => t.PostedAt >= monthStart && t.PostedAt <= monthEnd";
const year = `row.GetDateTime("customer_since").Year`;
const property = "public int CustomerSince { get; set; }";
const inPage = (name: string, by: string, expected: Partial<Case>): Case => ({ name, file: BANK.accountRow, piece: closing, by, ...expected });
const inFilter = (name: string, by: string, expected: Partial<Case>): Case => ({ name, file: BANK.statement, piece: filter, by, ...expected });
const inCustomers = (name: string, piece: string, by: string, expected: Partial<Case>): Case => ({ name, file: BANK.customerRepository, piece, by, ...expected });
const inCustomer = (name: string, by: string, expected: Partial<Case>): Case => ({ name, file: BANK.customer, piece: property, by, ...expected });

const cases: readonly Case[] = [
  // Mission 1
  inPage("after a dot, the bank's own properties come first", "return account.|", { first: ["ClosedOn", "Id", "Nickname", "OpenedOn"], hasNot: ["AccountRepository", "return"] }),
  inPage("a DateTime? has a Value", "return account.ClosedOn.|", { has: ["HasValue", "Value", "GetValueOrDefault", "ToString"], hasNot: ["AddDays", "Year"] }),
  inPage("after ?. it is a DateTime", "return account.ClosedOn?.|", { has: ["ToString", "AddDays", "Year", "Date"], hasNot: ["HasValue", "Value"] }),
  inPage("in the middle of a word after a dot", "return account.ClosedOn?.ToS|", { has: ["ToString"] }),
  inPage("a line without an end, before the next one", "var day = account.ClosedOn?.|\n        day = null;\n        return day.ToString();", { has: ["AddDays"] }),
  inPage("a variable, before a line that starts with a name", "account.|\n        account = null;\n        return null;", { has: ["ClosedOn"] }),
  inPage("a variable is the first suggestion", "return a|", { first: ["account"], has: ["AccountRow", "ClosingDate", "null", "new"], hasNot: ["while"] }),
  inPage("a statement can start with a keyword", "i|", { has: ["if", "return", "var", "account"], hasNot: ["public", "namespace"] }),
  inPage("a variable that comes later is not there yet", "la| var later = 1; return null;", { hasNot: ["later"] }),
  inPage("members of a class that is only a name", "return string.|", { has: ["IsNullOrEmpty", "Format", "Empty"], hasNot: ["Length"] }),
  // Mission 2
  inFilter("Where and Sum, which are extension methods", filter, { file: BANK.statement, piece: "transactions.Where(", by: "transactions.|(", has: ["Where", "Sum", "Select", "OrderBy", "ToList"], hasNot: ["AsSpan"] }),
  inFilter("what t is, inside Where", "t => t.|", { first: ["Amount", "Description", "PostedAt"] }),
  inFilter("what t is, after half of the condition", "t => t.PostedAt >= monthStart && t.|", { first: ["Amount", "Description", "PostedAt"] }),
  inFilter("members of a DateTime", "t => t.PostedAt >= monthStart && t.PostedAt < monthEnd.|", { has: ["AddDays", "AddHours", "Date", "Day"], hasNot: ["TryFormat"] }),
  inFilter("parameters and t", "t => t.PostedAt >= mon|", { first: ["monthEnd", "monthStart", "t", "transactions"] }),
  // Mission 3
  inCustomers("the bank's database", year, "row.|", { has: ["GetNullableDateTime", "GetDateTime", "GetString"] }),
  inCustomers("a property that is still missing, where a new customer is filled in", `Phone = row.GetString("phone"),`, "|", { first: ["Phone"], hasNot: ["CustomerSince", "row"] }),
  inCustomers("only what is still missing at the end of that list", `Phone = row.GetString("phone"),\n                CustomerSince = ${year}`, `CustomerSince = ${year},\n                |`, { first: ["Phone"], hasNot: ["Name", "row"] }),
  inCustomer("the types for a new property", `${property}\n    public Da|`, { has: ["string", "static", "Customer"], hasNot: ["City", "return"] }),
  inCustomer("a type that needs its namespace first", `${property}\n    public System.Da|`, { has: ["DateTime", "Decimal"] }),
  inCustomers("namespaces", "using System.Linq;", "using System.|", { has: ["Linq", "Globalization", "Collections"], hasNot: ["DateTime"] }),
  inCustomers("the bank's own projects", "using System.Linq;", "using |", { has: ["CustomerLookup", "System", "ThirdPrairie"], hasNot: ["Microsoft"] }),
  { name: "attributes have their short name", file: BANK.customerPageTests, piece: "[Test]", by: "[Te|", has: ["Test"], hasNot: ["TestAttribute", "Account"] },
  // The compiler restarts after player code that ends with this exception. Its name in a list must not do that.
  inPage("exceptions, such as OutOfMemoryException", "throw new System.|", { has: ["OutOfMemoryException", "DateTime"] }),
  // Nothing to suggest
  inPage("a new name", "var clo| = account.ClosedOn;", { first: [] }),
  inCustomer("the name of a new property", `${property}\n    public string Na|`, { first: [] }),
  inPage("in a comment", "// The acc|\n        return null;", { first: [] }),
  inPage("in a text", `return "acc|";`, { first: [] }),
  inPage("in a text that does not end", `return "acc|`, { first: [] }),
  inPage("in a number", "return 1.|", { first: [] }),
];

/** The cursor's place, and all files with the code around it. */
function prepare(files: SourceFiles, { file, piece, by }: Pick<Case, "file" | "piece" | "by">): [SourceFiles, string, number, number] {
  const old = files[file]!;
  assert.ok(old.includes(piece), `${file} does not contain: ${piece}`);
  const start = old.indexOf(piece);
  const before = old.slice(0, start) + by.slice(0, by.indexOf("|"));
  const lines = before.split("\n");
  return [{ ...files, [file]: before + by.slice(by.indexOf("|") + 1) + old.slice(start + piece.length) }, file, lines.length, lines.at(-1)!.length + 1];
}

export async function checkCompletion(page: Page, check: (name: string, action: () => unknown) => Promise<void>, files: SourceFiles): Promise<void> {
  const complete = async (place: ReturnType<typeof prepare>) =>
    (await page.evaluate((question) => window.compilerPage.complete(...question), place));
  for (const { name, has = [], hasNot = [], first, ...code } of cases) {
    await check(`Completion, ${name}`, async () => {
      const names = (await complete(prepare(files, code))).map((completion) => completion.name);
      const list = names.join(", ").slice(0, 600);
      assert.deepEqual(has.filter((wanted) => !names.includes(wanted)), [], `Missing in: ${list}`);
      assert.deepEqual(hasNot.filter((unwanted) => names.includes(unwanted)), [], `Too much in: ${list}`);
      if (first) {
        assert.deepEqual(names.slice(0, Math.max(1, first.length)), first);
      }
    });
  }
  await check("Completion shows declarations as C# 6 writes them", async () => {
    const signatures = async (by: string, piece: string, file: string) =>
      Object.fromEntries((await complete(prepare(files, { file, piece, by }))).map(({ name, signature }) => [name, signature]));
    const date = await signatures("return account.ClosedOn?.|", closing, BANK.accountRow);
    assert.equal(date["AddDays"], "DateTime DateTime.AddDays(double value)");
    assert.equal(date["ToString"], "string DateTime.ToString() (+ 3 more)");
    const list = await signatures("transactions.|(", "transactions.Where(", BANK.statement);
    assert.equal(list["Where"], "IEnumerable<Transaction> Where(Func<Transaction, bool> predicate) (+ 1 more)");
  });
  await check("A call shows its parameters, and which one comes next", async () => {
    const describe = (file: string, piece: string, by: string) =>
      page.evaluate((question) => window.compilerPage.describeCall(...question), prepare(files, { file, piece, by }));
    const format = await describe(BANK.accountRow, closing, `return account.ClosedOn?.ToString("MMM", |`);
    assert.deepEqual([format?.signatures[format.active]?.label, format?.parameter], ["string DateTime.ToString(string format, IFormatProvider provider)", 1]);
    const empty = await describe(BANK.accountRow, closing, "return account.ClosedOn.Value.ToString(|)");
    assert.equal(empty?.signatures[empty.active]?.label, "string DateTime.ToString(string format)");
    const where = await describe(BANK.statement, `Where(${filter})`, "Where(|");
    assert.equal(where?.signatures[0]?.label, "IEnumerable<Transaction> Where(Func<Transaction, bool> predicate)");
    assert.equal(await describe(BANK.accountRow, closing, "|"), null);
  });
  await check("Completion of code with an endless loop runs nothing", async () => {
    const place = prepare(files, { file: BANK.accountRow, piece: closing, by: "while (true) { } return account.|" });
    assert.ok((await complete(place)).length > 0);
  });
  await check("Completion survives files that are not C# at all", async () => {
    for (const by of ["|", "}}}}|", "((((|", "<<<<<<< master\n        account.|\n=======", "?.|", "[|", "new |", "new { |", "\"\\|", "$\"{account.|}\"", "@|", "#if |"]) {
      await complete(prepare(files, { file: BANK.accountRow, piece: closing, by }));
      await complete(prepare(files, { file: BANK.accountRow, piece: files[BANK.accountRow]!, by }));
    }
    assert.ok((await complete(prepare(files, { file: BANK.accountRow, piece: closing, by: "return account.|" }))).length > 0);
  });
  await check("Very fast typing: only the newest question is answered, and quickly", async () => {
    const place = prepare(files, { file: BANK.accountRow, piece: closing, by: "return account.|" });
    const { answered, last, milliseconds } = await page.evaluate(async (question) => {
      const started = performance.now();
      const answers = await Promise.all(Array.from({ length: 40 }, () => window.compilerPage.complete(...question)));
      return { answered: answers.filter(({ length }) => length > 0).length, last: answers.at(-1)!.length, milliseconds: performance.now() - started };
    }, place);
    assert.ok(last > 0 && answered <= 2, `${answered} of 40 questions were answered`);
    assert.ok(milliseconds < 1500, `${milliseconds} ms`);
  });
}
