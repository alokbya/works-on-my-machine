// Every piece of C# on the pages goes through the real compiler and then runs. What a page calls wrong must be wrong in
// the way that it says.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, it } from "vitest";
import { pageAt } from "../pages.ts";
import { allText, readBlocks, untested } from "./blocks.ts";
import { type CSharpResult, runCSharp } from "./csharp.ts";

const USING = "using System;\nusing System.Collections.Generic;\nusing System.Linq;\n";
/** A program from its other classes and methods, and what it does. */
const program = (rest: string, main: string, using = USING) => `${using}static class Program\n{\n${rest}\nstatic void Main()\n{\n${main}\n}\n}\n`;
const print = (...values: readonly string[]) => values.map((value) => `Console.WriteLine(${value});`).join("\n");
/** Prints what the expression gives, or the exception that it throws. */
const attempt = (...values: readonly string[]) =>
  values.map((value) => `try { Console.WriteLine(${value}); } catch (Exception e) { Console.WriteLine(e.GetType().Name + ": " + e.Message); }`).join("\n");

const code = (address: string) => readBlocks(address, "csharp");
const CRASH = "InvalidOperationException: Nullable object must have a value.";
const programs: Record<string, string> = {};
/** The code of the package that a program uses. */
const libraries: Record<string, string> = {};
const checks: { name: string; look: (result: CSharpResult) => void }[] = [];

function prints(name: string, source: string, ...lines: readonly string[]): void {
  programs[name] = source;
  checks.push({ name, look: (result) => expect(result).toMatchObject({ errors: [], output: lines.map((line) => `${line}\n`).join("") }) });
}

/** The compiler refuses the program with this message. If there is a page, then the page shows the message. */
function fails(name: string, source: string, message: string, page?: string): void {
  programs[name] = source;
  checks.push({ name, look: ({ errors }) => {
    expect(errors).toContain(message);
    if (page) {
      const [number, ...words] = message.split(": ");
      const text = allText(page);
      expect(text).toContain(number);
      // Pages write "…" for the names, which are different for every reader.
      expect(text.replace(/[`*]/g, "").replace(/'[^' ]+'/g, "'…'")).toContain(words.join(": ").replace(/[`*]/g, "").replace(/'[^' ]+'/g, "'…'").replace(/\.$/, ""));
    }
  } });
}

// Mission 1: a date that may be missing.

{
  const [crash, better] = code("semicolonsandsourdough.example/two-question-marks");
  prints("sourdough", program(`class Loaf { public DateTime? BakedOn; }
    static string Before(Loaf loaf) { ${crash} }
    static string After(Loaf loaf) { ${better} }`, `var baked = new Loaf { BakedOn = new DateTime(2015, 8, 30, 6, 5, 0) };\n${attempt("Before(baked)", "Before(new Loaf())", "After(baked)", "After(new Loaf())")}`),
  "Sun 6:05 AM", CRASH, "Sun 6:05 AM", "Still rising");
}
{
  const [crash] = code("heapunderflow.example/questions/60452");
  prints("question 60452", program("", crash!), CRASH);
}
{
  const [due, minutes] = code("csharp-handbook.example/dates-as-text");
  prints("dates as text", program("", `${due}${minutes}`), "Mar 7, 2014", "2014-05-07");
  const table = [...pageAt("csharp-handbook.example/dates-as-text")!.body.matchAll(/^(`.*`) \| .* \| (.*)$/gm)]
    .map(([, letters, examples]) => ({ letters: [...letters!.matchAll(/`(\w+)`/g)].map(([, group]) => group!), examples: examples!.split(", ") }));
  // One letter alone has another meaning, so each group stands behind a dash here, as it would in a real format.
  prints("letters of a date", program("", `var due = new DateTime(2014, 3, 7, 14, 5, 0);\n${print(...table.flatMap(({ letters }) => letters.map((group) => `due.ToString("-${group}").Substring(1)`)))}`),
    ...table.flatMap(({ examples }) => examples));
  prints("one letter alone", program("", 'Console.WriteLine(new DateTime(2014, 3, 7).ToString("d"));'), "3/7/2014");
}
{
  const page = "csharp-handbook.example/nullable-values";
  const [dates, long, short] = code(page);
  const show = (block: string) => `(DateTime? returnedOn) { ${block} return text; }`;
  prints("nullable values", program(`static string Long${show(long!)}\nstatic string Short${show(short!)}`,
    `${dates}${print("Long(returnedOn)", "Short(returnedOn)", "Long(null)", "Short(null)")}
    DateTime? nothing = null;\n${attempt("nothing.HasValue", "nothing == null", "nothing.Value", 'nothing.GetValueOrDefault().ToString("MMMM d, yyyy")')}`),
  "March 9", "March 9", "Still on loan", "Still on loan", "False", "True", CRASH, "January 1, 0001");
  const wrong = (line: string) => program("", `DateTime? returnedOn = null;\n${line}`);
  fails("a format on a DateTime?", wrong('returnedOn.ToString("MMMM d");'), "CS1501: No overload for method 'ToString' takes 1 arguments", page);
  fails("?? with a date and text", wrong('var text = returnedOn ?? "none";'), "CS0019: Operator '??' cannot be applied to operands of type 'DateTime?' and 'string'", page);
  fails("DateTime? in a DateTime", wrong("DateTime date = returnedOn;"),
    "CS0266: Cannot implicitly convert type 'System.DateTime?' to 'System.DateTime'. An explicit conversion exists (are you missing a cast?)");
}
{
  const page = "heapunderflow.example/questions/1042";
  const [crash, better] = code(page);
  prints("question 1042", program("", crash!), `NullReferenceException: ${readBlocks(page, "text")[0]!.trim()}`);
  prints("question 1042, better", program("", `string name = null;\n${better}${print("name")}`), "(no name given)");
}
{
  const [crash, zero, better] = code("heapunderflow.example/questions/31877");
  prints("question 31877", program(`class Label { public string Text; } class Member { public DateTime? LastVisit; }
    static string First(Member member) { var label = new Label(); ${crash} return label.Text; }
    static string Second(Member member) { var label = new Label(); ${zero} return label.Text; }
    static string Third(Member member) { var label = new Label(); ${better} return label.Text; }`,
  `var visited = new Member { LastVisit = new DateTime(2011, 9, 14) };\n${attempt("First(visited)", "First(new Member())", "Second(visited)", "Second(new Member())", "Third(visited)", "Third(new Member())")}`),
  "9/14/2011", CRASH, "9/14/2011", "1/1/0001", "9/14/2011", "No visits yet");
}
{
  const [field, method] = code("gordscodeattic.example/2007/02/empty-dates");
  const gord = (body: string) => program(`class Member { ${field} }\nstatic string Show(Member member) { ${body} }`,
    print("Show(new Member())", "Show(new Member { LeftOn = new DateTime(2007, 2, 11) })"));
  fails("Gord's quotes", gord(method!), "CS1056: Unexpected character '“'", "csharp-handbook.example/compiler-errors");
  prints("Gord with straight quotes", gord(method!.replace(/[“”]/g, '"')), "", "Feb 11, 2007");
}
{
  const [crash, short, long] = code("heapunderflow.example/questions/58213");
  prints("question 58213", program(`class Account { public DateTime? ClosedOn; }
    static string First(Account account) { ${crash} }
    static string Short(Account account) { ${short} }
    static string Long(Account account) { ${long} }`,
  `var closed = new Account { ClosedOn = new DateTime(2014, 3, 7) };\n${attempt("First(new Account())", "Short(closed)", "Short(new Account())", "Long(closed)", "Long(new Account())")}`),
  CRASH, "Mar 7, 2014", "N/A", "Mar 7, 2014", "N/A");
}

// Mission 2: the last day of a month. Every range runs over the same moments around the end of June 2015.

const MOMENTS = `static readonly DateTime first = new DateTime(2015, 6, 1), last = new DateTime(2015, 6, 30);
  static readonly DateTime[] moments = { new DateTime(2015, 5, 31, 23, 59, 59), first, last, new DateTime(2015, 6, 30, 18, 0, 0),
    new DateTime(2015, 6, 30, 23, 59, 30), new DateTime(2015, 7, 1) };`;
const [MIDNIGHT, EVENING, LAST_MINUTE, NEXT_MONTH] = ["30 00:00:00", "30 18:00:00", "30 23:59:30", "1 00:00:00"] as const;
const range = (rest: string, property: string, query: string) => program(`${MOMENTS}\n${rest}`, `foreach (var item in ${query}) Console.WriteLine(item.${property}.ToString("d HH:mm:ss").TrimStart());`);
{
  const visits = "class Visit { public DateTime StartedAt; } static readonly List<Visit> visits = moments.Select(m => new Visit { StartedAt = m }).ToList();";
  const [first, minute, better] = code("heapunderflow.example/questions/22790").map((line) => line.replace("var inMonth = ", "").replace(/;\s*$/, ""));
  prints("question 22790", range(visits, "StartedAt", first!), NEXT_MONTH, MIDNIGHT);
  prints("question 22790, the last minute", range(visits, "StartedAt", minute!), NEXT_MONTH, MIDNIGHT, EVENING);
  prints("question 22790, better", range(visits, "StartedAt", better!), NEXT_MONTH, MIDNIGHT, EVENING, LAST_MINUTE);
}
{
  const [query] = code("heapunderflow.example/questions/47106");
  const orders = `class Order { public DateTime OrderDate; public decimal Total = 1.50m; } static readonly DateTime start = first, end = last;
    static readonly List<Order> orders = moments.Select(m => new Order { OrderDate = m }).ToList();`;
  prints("question 47106", range(orders, "OrderDate", query!), NEXT_MONTH, MIDNIGHT, EVENING, LAST_MINUTE);
  prints("question 47106, the money", program(`${MOMENTS}\n${orders}`, print(`${query!.trim()}.Sum(o => o.Total)`)), "6.00");
}
{
  const [query] = code("northwharf-consulting.example/insights/month-end-reporting");
  const transactions = `class Transaction { public DateTime PostedAt; } static readonly DateTime monthStart = first, monthEnd = last;
    static readonly List<Transaction> transactions = moments.Select(m => new Transaction { PostedAt = m }).ToList();`;
  prints("Northwharf", range(transactions, "PostedAt", query!), NEXT_MONTH, MIDNIGHT, EVENING, LAST_MINUTE, NEXT_MONTH);
}
{
  const [day, compare, inside, date] = code("csharp-handbook.example/dates-and-times");
  prints("dates and times", program("", `${day}${compare}var firstDay = new DateTime(2015, 2, 1);\nConsole.WriteLine(${inside});\n${date}`),
    "2/28/2015 12:00:00 AM", "3/1/2015 12:00:00 AM", "False", "True", "True");
}
{
  const page = "csharp-handbook.example/filtering-lists";
  const [short, long] = code(page);
  const loans = `class Loan { public int DaysLate; public decimal Fine; public string Title; }
    static readonly List<Loan> loans = new List<Loan> { new Loan { DaysLate = 3, Fine = 0.75m, Title = "A" }, new Loan { DaysLate = 0, Fine = 9m }, new Loan { DaysLate = 40, Fine = 10m } };`;
  prints("filtering lists", program(`${loans}\nstatic decimal Short() { ${short} return fines; }\nstatic decimal Long() { ${long} return fines; }`, print("Short()", "Long()", "loans.Select(loan => loan.Title).First()")), "10.75", "10.75", "A");
  fails("no using System.Linq", program(loans, short!, USING.replace("using System.Linq;\n", "")),
    "CS1061: 'List<Program.Loan>' does not contain a definition for 'Where' and no accessible extension method 'Where' accepting a first argument of type 'List<Program.Loan>' could be found (are you missing a using directive or an assembly reference?)");
}
{
  const page = "heapunderflow.example/questions/8831";
  const [theirs, yours] = code(page)[0]!.split("\n\n");
  const loans = "class Loan { public DateTime ReturnBy; } static readonly List<Loan> loans = new List<Loan> { new Loan() }; static readonly DateTime today = new DateTime(2015, 1, 1);";
  fails("question 8831", program(loans, theirs!), readBlocks(page, "text")[0]!.trim().replace("error ", ""), page);
  prints("question 8831, better", program(loans, `${yours}${print("late.Count()")}`), "1");
}
{
  const [change] = code("heapunderflow.example/questions/39984");
  prints("question 39984", program(`class Assert { public static void AreEqual<T>(T expected, T actual) { Console.WriteLine(expected.Equals(actual)); } }
    class Invoice { public decimal Total = 295.50m; }`, `var invoice = new Invoice();\n${change}`), "True");
}

// Mission 3: a new value on its way through the program.

{
  const page = "csharp-handbook.example/classes-and-properties";
  const [book, make] = code(page);
  prints("classes", program(book!, `${make}${print("book.Title", "book.Year", "book.LastBorrowedOn == null")}`), "Bridges of the Upper Midwest", "1987", "True");
  fails("a missing comma", program(book!, make!.replace("1987,", "1987")), "CS1003: Syntax error, ',' expected");
  fails("a property that nobody wrote", program(book!.replace(/.*LastBorrowedOn.*\n/, ""), make!), "CS0117: 'Program.Book' does not contain a definition for 'LastBorrowedOn'");
  fails("a class without the question mark", program(book!.replace("DateTime?", "DateTime"), make!),
    "CS0037: Cannot convert null to 'DateTime' because it is a non-nullable value type", "csharp-handbook.example/compiler-errors");
}

// Mission 4: whole numbers lose their fraction.

{
  const [zero, late, better] = code("heapunderflow.example/questions/4471");
  const numbers = "int won = 7; int played = 19;";
  prints("question 4471", program("", `${zero}${print("percent")}`), "0");
  prints("question 4471, the cast is late", program("", `${numbers}${late}${print("percent")}`), "0");
  prints("question 4471, better", program("", `${numbers}${better}${print('percent.ToString("0") + "%"')}`), "37%");
}
{
  const [share] = code("heapunderflow.example/questions/51230");
  const votes = "int votes = 5; int allVotes = 12;";
  prints("question 51230", program("", `${votes}${share}${print("share")}`), "0.42");
  prints("question 51230, times 100", program("", `${votes}${share!.replace("allVotes,", "allVotes * 100,")}${print('share.ToString("0")')}`), "42");
}
{
  const page = "csharp-handbook.example/dividing-numbers";
  const [three, percent] = code(page);
  prints("dividing numbers", program("", `${three}${percent}${print("wrong", "alsoWrong", "right", "percent")}`), "0", "0", "0.375", "37.5");
  const table = [...pageAt(page)!.body.matchAll(/^`(.*)` \| `(.*)` \| /gm)].map(([, expression, result]) => ({ expression: expression!, result: result! }));
  expect(table).toHaveLength(5);
  prints("the table of divisions", program("", print(...table.map(({ expression }) => expression))), ...table.map(({ result }) => result));
}
{
  const blocks = code("csharp-handbook.example/numbers-as-text");
  prints("numbers as text", program("", blocks.join("")), ...blocks.flatMap((block) => [...block.matchAll(/\/\/ (.*)$/gm)].map(([, result]) => result!)));
  prints("a share as text", program("", print('0.42m.ToString("0")')), "0");
}
{
  const [percent] = code("gordscodeattic.example/2006/11/percentages");
  prints("Gord's percentage", program("", `int answered = 52; int asked = 89;${percent}${print("percent", "200 / 3")}`), "58", "66");
}
{
  const [short, better] = code("heapunderflow.example/questions/29018");
  const each = (line: string) => `foreach (var answers in new[] { 25, 20, 15 }) { int parents = 60; ${line} ${print("percent")} }`;
  prints("question 29018", program("", each(short!)), "41", "33", "25");
  prints("question 29018, better", program("", each(better!)), "42", "33", "25");
}
{
  const [zero, better] = code("semicolonsandsourdough.example/zero-percent-water");
  prints("a dough with 0% water", program("", `${zero}${print("hydration", "water / flour")}`), "0", "0");
  prints("a dough with 72% water", program("", `int water = 720; int flour = 1000;${better}${print("hydration")}`), "72");
}
{
  const [exam, better] = code("cs.ostler.example/~rquill/cs214/lecture-2");
  prints("last year's exam", program("", `${exam}${print("11 / 12")}`), "0", "0");
  prints("last year's exam, better", program("", `int passed = 5; int students = 12;\nConsole.WriteLine(Math.Round(${better!.trim().replace("Console.WriteLine(", "").replace(/\);$/, "")}, 2));`), "41.67");
}

// Mission 5: the C# around a query.

const DATABASE = `class Row { public object Cell; public bool IsNull(string column) { return Cell == null; } public decimal GetMoney(string column) { return (int)Cell / 100m; } }`;
{
  const [paid] = code("heapunderflow.example/questions/33512");
  prints("question 33512", program(DATABASE, `foreach (var row in new[] { new Row(), new Row { Cell = 1250 } }) { ${paid} ${print("paid")} }`), "0", "12.5");
}
{
  const [query, long] = code("csharp-handbook.example/asking-a-database");
  prints("asking a database", program("class Database { public string Query(string sql, params object[] values) { return sql.Count(letter => letter == '?') + \" \" + values.Length; } }",
    `var database = new Database(); var firstDay = new DateTime(2015, 3, 1); var nextMonth = firstDay.AddMonths(1);\n${query}${long}${print("rows", "LateLoans.Split('\\n').Length")}`), "2 2", "5");
}

// Mission 6: half a cent.

{
  const [school, away, double, decimal] = code("heapunderflow.example/questions/7703");
  prints("question 7703", program("", `${school}${away}{ ${double} }{ ${decimal} }`), "2", "4", "3", "2.17", "2.18");
}
{
  const page = "heapunderflow.example/questions/44617";
  const [tax] = code(page);
  const invoice = (type: string) => `class Invoice { public decimal Amount; public ${type} Rate; }\nstatic decimal Tax(Invoice invoice) { ${tax} }`;
  prints("question 44617", program(invoice("decimal"), print("Tax(new Invoice { Amount = 12.50m, Rate = 7m })", "Tax(new Invoice { Amount = 10.10m, Rate = 7.5m })")), "0.88", "0.76");
  fails("question 44617 with a double", program(invoice("double"), ""), "CS0019: Operator '*' cannot be applied to operands of type 'decimal' and 'double'", page);
}
{
  const page = "csharp-handbook.example/money";
  const [compare, fee, convert] = code(page);
  prints("money", program("", `${compare}${fee}${convert}${print("fee", "discount == 11.61m", "(price / 7).ToString().Split('.')[1].Length")}`), "False", "True", "12.5", "True", "26");
  fails("a decimal without its m", program("", fee!.replace("m;", ";")), "CS0664: Literal of type double cannot be implicitly converted to type 'decimal'; use an 'M' suffix to create a literal of this type");
}
{
  const page = "csharp-handbook.example/rounding";
  const [nearly] = code(page);
  const table = [...pageAt(page)!.body.matchAll(/^`(\d.*)` \| (.*) \| (.*)$/gm)].map(([, number, even, away]) => ({ number: number!, even: even!, away: away! }));
  expect(table).toHaveLength(6);
  prints("rounding", program("", `${nearly}${print(...table.flatMap(({ number }) => [`Math.Round(${number}, 2)`, `Math.Round(${number}, 2, MidpointRounding.AwayFromZero)`]))}`),
    "1", "1.01", ...table.flatMap(({ even, away }) => [even, away]));
}
{
  const blocks = code("nullterminated.example/log/not-there");
  prints("the number is not there", program("", blocks.join("")), ...blocks.flatMap((block) => [...block.matchAll(/\/\/ (.*)$/gm)].map(([, result]) => result!)));
}
{
  const [floor] = code("gordscodeattic.example/2008/04/rounding-money");
  prints("Gord's half a cent", program(`static double Rounded(double amount) { ${floor} return rounded; }`, print("Rounded(2.125)", "Rounded(1.005)")), "2.13", "1");
}
{
  const page = "heapunderflow.example/questions/20655";
  const [refused, cast, born] = code(page);
  fails("question 20655", program("", refused!), "CS0019: Operator '*' cannot be applied to operands of type 'decimal' and 'double'", page);
  prints("question 20655, better", program("", `decimal price = 40m; { double discount = 0.15; ${cast}${print("saved == 6m")} } { ${born}${print("price * discount == 6m")} }`), "True", "True");
}

// Mission 7: a package, in both of its versions.

const PACKAGES = join(import.meta.dirname, "../../developer-tools/compiler/packages");
const versionOfRungs = (version: string) => {
  const folder = join(PACKAGES, `Rungs.${version}`);
  const sources = readdirSync(folder).filter((name) => name.endsWith(".cs")).map((name) => readFileSync(join(folder, name), "utf8").replace("namespace Rungs;", ""));
  return `namespace Rungs { ${sources.join("\n")} }`;
};
const [RUNGS_1, RUNGS_2] = [versionOfRungs("1.4.2"), versionOfRungs("2.1.0")];
const WITH_RUNGS = `${USING}using Rungs;\n`;
function printsWith(library: string, name: string, source: string, ...lines: readonly string[]): void {
  libraries[name] = library;
  prints(name, source, ...lines);
}
/** What the comments of the page promise, one for each line that prints something. */
const promised = (...blocks: readonly string[]) => blocks.flatMap((block) => [...block.matchAll(/Console\.WriteLine.*\/\/ (.*)$/gm)].map(([, result]) => result!));
{
  const [old] = code("rungs.example/docs/1");
  printsWith(RUNGS_1, "Rungs 1", program("", old!, WITH_RUNGS), ...promised(old!));
  printsWith(RUNGS_1, "Rungs 1 without Otherwise", program("", attempt("new Ladder<int>().UpTo(2m, 4).Find(3m)"), WITH_RUNGS), "InvalidOperationException: There is no rung for 3.");
  printsWith(RUNGS_1, "Rungs 1 counts", program("", print("new Ladder<int>().UpTo(2m, 4).Otherwise(5).Count"), WITH_RUNGS), "2");
}
{
  const blocks = code("rungs.example/docs/2");
  printsWith(RUNGS_2, "Rungs 2", program("", blocks.join(""), WITH_RUNGS), ...promised(...blocks));
}
{
  const [asked, renamed, above] = code("heapunderflow.example/questions/61520");
  printsWith(RUNGS_1, "question 61520, before", program("", asked!, WITH_RUNGS), "0");
  printsWith(RUNGS_2, "question 61520, after", program("", asked!, WITH_RUNGS), "5");
  printsWith(RUNGS_2, "question 61520, with a new name", program("", `${renamed}${print("discounts.Find(100m)")}`, WITH_RUNGS), "5");
  printsWith(RUNGS_2, "question 61520, better", program("", `${above}${print("discounts.Find(100m)", "discounts.Find(100.5m)", "discounts.Find(500m)", "discounts.Find(501m)")}`, WITH_RUNGS), "0", "5", "5", "10");
}
{
  const [old, better] = code("heapunderflow.example/questions/40266");
  const show = print("postage.Find(2m)", "postage.Find(30m)", "postage.Find(400m) == null");
  printsWith(RUNGS_1, "question 40266, in 2013", program("", `${old}${show}`, WITH_RUNGS), "4.50", "12", "True");
  printsWith(RUNGS_2, "question 40266, today", program("", `${old}${print("postage.Find(2m)")}`, WITH_RUNGS), "7");
  printsWith(RUNGS_2, "question 40266, better", program(better!, print("PriceFor(2m)", "PriceFor(29.9m)", "PriceFor(30m) == null"), WITH_RUNGS), "4.50", "12", "True");
}
{
  const page = "heapunderflow.example/questions/61811";
  const [zero, better] = code(page);
  const prices = "static readonly Ladder<int> prices = new Ladder<int>().From(0m, 20).From(18m, 35).Until(80m);";
  printsWith(RUNGS_2, "question 61811", program(prices, attempt("prices.Find(79m)", "prices.Find(80m)"), WITH_RUNGS), "35", readBlocks(page, "text")[0]!.trim());
  printsWith(RUNGS_2, "question 61811, two answers", program(`${prices}\nstatic int Zero(int age) { ${zero} }\nstatic string Better(int age) { ${better} }`, print("Zero(80)", "Better(80)", "Better(79)"), WITH_RUNGS), "0", "free", "35 dollars");
}

// The list of compiler errors.

for (const [name, main, message] of [
  ["CS0103", "Console.WriteLine(total);", "CS0103: The name 'total' does not exist in the current context"],
  ["CS0246", "Thing x;", "CS0246: The type or namespace name 'Thing' could not be found (are you missing a using directive or an assembly reference?)"],
  ["CS0029", "DateTime? closedOn = null; string text = closedOn;", "CS0029: Cannot implicitly convert type 'System.DateTime?' to 'string'"],
  ["CS0029 with one =", "int x = 1; if (x = 2) { }", "CS0029: Cannot implicitly convert type 'int' to 'bool'"],
  ["CS0664", "decimal price = 12.50;", "CS0664: Literal of type double cannot be implicitly converted to type 'decimal'; use an 'M' suffix to create a literal of this type"],
  ["CS1002", "int x = 1\nConsole.WriteLine(x);", "CS1002: ; expected"],
  ["CS1513", "{", "CS1513: } expected"],
  ["CS1012", "string text = 'Open';", "CS1012: Too many characters in character literal"],
  ["CS8300", "<<<<<<< HEAD\nint x = 1;\n=======\nint x = 2;\n>>>>>>> origin", "CS8300: Merge conflict marker encountered"],
  ["CS0165", "string text; Console.WriteLine(text);", "CS0165: Use of unassigned local variable 'text'"],
  ["CS8059", "string x = null; Console.WriteLine(x is not null);", "CS8059: Feature 'pattern matching' is not available in C# 6. Please use language version 7.0 or greater."],
] as const) {
  fails(name, program("", main), message);
}
fails("CS0102", program("class Book { public int Year; public int Year; }", ""), "CS0102: The type 'Program.Book' already contains a definition for 'Year'");
fails("CS0161", program("static string Show(int? x) { if (x != null) { return \"\"; } }", ""), "CS0161: 'Program.Show(int?)': not all code paths return a value");
fails("DateTime without using System", program("static DateTime Now;", "", ""), "CS0246: The type or namespace name 'DateTime' could not be found (are you missing a using directive or an assembly reference?)");

let results: Readonly<Record<string, CSharpResult>> = {};
beforeAll(() => { results = runCSharp(programs, libraries); }, 180_000);

it.each(checks)("C#: $name", ({ name, look }) => look(results[name]!));

it("translates every message of the compiler that these programs get", () => {
  const page = allText("csharp-handbook.example/compiler-errors");
  const codes = new Set(Object.values(results).flatMap(({ errors }) => errors.map((message) => message.slice(0, 6))));
  expect([...codes].filter((number) => !page.includes(number))).toEqual([]);
});

it("leaves no C# on the pages untested", () => {
  expect(untested("csharp")).toEqual([]);
});
