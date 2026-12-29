// Runs the game's C# compiler in a real browser: every answer of every mission (rule 4 in section 10 of INTENT.md),
// endless loops, and the pages of the bank's app.
//   npm run check -- compiler
//
// Fifteen visitors run at the same time, each with its own compiler.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { describeBuild, describeCrash } from "../../src/shared/build-text.ts";
import type { CSharpBuild, SiteResponse, SourceFiles } from "../../src/shared/computer.ts";
import { type Answer, type Mission, readMission, startingFiles, withHiddenTests } from "../../src/shared/formats/mission.ts";
import { DIFFICULTIES, FIRST_MISSIONS, isMissionId, MISSION_IDS } from "../../src/shared/missions.ts";
import { filesOfAnswer, filesWithAnswer, filesWithTestsOfSolution, readAnswers, SOLUTION } from "../answers.ts";
import { BANK } from "../bank-files.ts";
import { openSite } from "../browser-page.ts";
import { readContent } from "../files.ts";
import { missionIds } from "../mission-format.ts";
import { createReport } from "../report.ts";
import { checkCompletion } from "./completion.ts";
import { checkCoworkerRequests } from "./coworker-requests.ts";
import type {} from "./main.ts";
import { checkPackages } from "./packages.ts";
import { buildPage } from "./page.ts";
import { checkProjects } from "./projects.ts";
import { checkReview, checkReviewOfAnswers } from "./review.ts";
import { checkSearch } from "./search.ts";

const { check, finish } = createReport();
const site = await openSite(await buildPage());
const content = readContent();
const bank = readMission(content, "mission-1");
/** The bank's code without any problem, and on the morning of a day with the first three missions. */
const fixed = bank.healthyFiles;
const morning = startingFiles(FIRST_MISSIONS.map((id) => readMission(content, id)));

const buildFiles = (page: Page, files: SourceFiles) => page.evaluate((all) => window.compilerPage.build(all), files);
/** The input goes in as text, because Playwright's types cannot follow a whole mission. */
const solves = (page: Page, files: SourceFiles, mission: Mission) => page.evaluate((input) => {
  const [sources, wanted] = JSON.parse(input) as [SourceFiles, Mission];
  return window.compilerPage.solves(sources, wanted);
}, JSON.stringify([files, mission]));
/** The hidden tests and the page checks together, as one result. */
async function runHiddenChecks(page: Page, files: SourceFiles, mission: Mission): Promise<CSharpBuild> {
  const build: CSharpBuild = Object.keys(mission.hiddenTests).length > 0
    ? await buildFiles(page, withHiddenTests(files, mission))
    : { outcome: "passed", diagnostics: [], tests: [], reason: null, milliseconds: 0 };
  const pages = await page.evaluate((input) => {
    const [sources, wanted] = JSON.parse(input) as [SourceFiles, Mission];
    return window.compilerPage.checkPages(sources, wanted);
  }, JSON.stringify([files, mission]));
  const outcome = build.outcome === "passed" && pages.length > 0 ? "tests failed" : build.outcome;
  return { ...build, outcome, tests: [...build.tests, ...pages] };
}
const openPath = (page: Page, files: SourceFiles, path: string): Promise<SiteResponse> =>
  page.evaluate(([all, address]) => window.compilerPage.openPage(all, address), [files, path] as const);

/** Changes one piece of one file. Fails if the piece is not there. */
function replace(files: SourceFiles, name: string, piece: string, by: string): SourceFiles {
  assert.ok(files[name]?.includes(piece), `${name} does not contain: ${piece}`);
  return { ...files, [name]: files[name]!.replace(piece, () => by) };
}

function expectResult(name: string, result: CSharpBuild, { outcome, shows = [] }: Answer["build"]): void {
  const text = describeBuild(result);
  const missing = shows.filter((part) => !text.includes(part));
  if (result.outcome !== outcome || missing.length > 0) {
    throw new Error(`${name}: expected "${outcome}"${missing.map((part) => `, showing: ${part}`).join("")}\n`
      + `but the result is "${result.outcome}":\n${text}`);
  }
}

/** `breaksRuntime` is for code that breaks .NET itself, which then prints its last words as errors in the console. */
async function group(
  name: string,
  options: Parameters<typeof site.visit>[0] & { readonly breaksRuntime?: true },
  action: (page: Page) => Promise<void>,
): Promise<void> {
  const { page, problems } = await site.visit(options);
  try {
    await page.goto(site.url);
    await page.evaluate((sql) => window.compilerPage.reset(sql), bank.seedSql);
    await page.evaluate(() => window.compilerPage.start());
    await action(page);
  } catch (error) {
    await check(`${name}: stopped early`, () => { throw error; });
  }
  if (!options.breaksRuntime) {
    await check(`${name}: nothing went wrong on the page`, () => assert.deepEqual(problems, []));
  }
  await page.context().close();
}

const closingDate = `return account.ClosedOn.Value.ToString("MMM d, yyyy");`;
const limits: readonly (readonly [label: string, code: string, expected: Answer["build"]])[] = [
  ["C# 9 syntax, which 2015 did not have", `return account.ClosedOn is not null ? account.ClosedOn.Value.ToString("MMM d, yyyy") : "Open";`,
    { outcome: "did not compile", shows: ["error CS8059: Feature 'pattern matching' is not available in C# 6."] }],
  ["an endless loop", `while (account.ClosedOn == null) { } ${closingDate}`, { outcome: "stopped", shows: ["3 seconds"] }],
  ["an endless loop that also fills memory", `var copies = new System.Collections.Generic.List<string>(); while (true) { copies.Add(new string('x', 10000)); }`,
    { outcome: "stopped", shows: ["stopped"] }],
  ["an endless loop that also fills memory with long texts", `var copies = new System.Collections.Generic.List<string>(); while (true) { copies.Add(new string('x', 20000)); }`,
    { outcome: "stopped", shows: ["stopped"] }],
  ["a method that calls itself forever", "return ClosingDate(account);", { outcome: "stopped", shows: ["calling itself"] }],
];

const newer = ["mission-4", "mission-5", "mission-6"];
const newest = ["mission-7"];
const answerGroups: readonly (readonly [name: string, missions: readonly string[], options: Parameters<typeof site.visit>[0] & object])[] = [
  ["The first answers", missionIds(content).filter((id) => id !== "mission-3" && ![...newer, ...newest].includes(id)), { locale: "de-DE", timezoneId: "Europe/Berlin" }],
  // Its dates must not move to another day, wherever the player lives.
  ["Mission 3's answers", ["mission-3"], { locale: "de-DE", timezoneId: "Pacific/Auckland" }],
  ["The newer missions' answers", newer, { locale: "de-DE", timezoneId: "Pacific/Auckland" }],
  ["The newest mission's answers", newest, { locale: "de-DE", timezoneId: "Europe/Berlin" }],
];

const missions = MISSION_IDS.map((id) => ({ id, ...readMission(content, id) }));
type OneMission = (typeof missions)[number];
/** Every day that the game can choose: one mission of each difficulty. */
const days = DIFFICULTIES.reduce<OneMission[][]>(
  (all, difficulty) => all.flatMap((day) => missions.filter((mission) => mission.difficulty === difficulty).map((mission) => [...day, mission])), [[]]);

/**
 * Missions of one day must not disturb each other. In the morning only the test of the first one fails, and none is
 * solved. Then the player solves one after the other, and each time only that one is solved more.
 */
async function checkDay(page: Page, day: readonly OneMission[]): Promise<void> {
  let files = startingFiles(day);
  for (let solved = 0; solved <= day.length; solved++) {
    if (solved > 0) {
      files = { ...files, ...filesOfAnswer(content, day[solved - 1]!.id, "fix") };
    }
    const build = await page.evaluate((all) => window.compilerPage.test(all), files);
    const { failingTest } = day[0]!;
    expectResult(`The build with ${solved} solved`, build, { outcome: solved === 0 && failingTest ? "tests failed" : "passed" });
    const failed = new Set(build.tests.filter(({ crash }) => crash).map(({ name }) => name.split(".")[0]));
    assert.deepEqual([...failed], solved === 0 && failingTest ? [failingTest.file.split("/").at(-1)!.replace(".cs", "")] : []);
    const nowSolved = [];
    for (const mission of day) {
      nowSolved.push(await solves(page, files, mission));
    }
    assert.deepEqual(nowSolved, day.map((_, index) => index < solved));
  }
}

await Promise.all([
  // Four visitors, to save time. Their browsers are German, and must see the same dates and messages.
  ...answerGroups.map(([name, ids, options]) => group(name, options, async (page) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));
    for (const id of ids) {
      const mission = readMission(content, id);
      await page.evaluate((sql) => window.compilerPage.reset(sql), mission.seedSql);
      for (const answer of readAnswers(content, id).answers) {
        await check(`${id}, ${answer.kind}: ${answer.label}`, async () => {
          const files = filesWithAnswer(content, id, answer.id);
          const built = await page.evaluate((all) => window.compilerPage.test(all), files);
          expectResult("The build", built, answer.build);
          if (answer.hiddenTests) {
            expectResult("The hidden checks", await runHiddenChecks(page, files, mission), answer.hiddenTests);
          }
          if (answer.kind !== "step") {
            const solved = built.outcome === "passed" && await solves(page, files, mission);
            assert.equal(solved, answer.kind === "untested" ? answer.kind : answer.kind === "correct",
              solved === true ? "The ticket could be closed" : `The ticket could not be closed${solved ? ", because of its test" : ""}`);
          }
        });
      }
      if (isMissionId(id)) {
        await check(`${id}: the tests of the reference solution fail for the original code and for every wrong answer`, async () => {
          const build = (answer: string) => page.evaluate((all) => window.compilerPage.test(all), filesWithTestsOfSolution(content, id, answer));
          expectResult("The solution", await build(SOLUTION), { outcome: "passed" });
          const unnoticed = [];
          for (const answer of readAnswers(content, id).answers.filter(({ kind }) => kind === "start" || kind === "wrong")) {
            if ((await build(answer.id)).outcome === "passed") {
              unnoticed.push(answer.id);
            }
          }
          assert.deepEqual(unnoticed, []);
        });
      }
    }
    await check(`${name}: building and testing sends nothing over the network`, () =>
      // A new worker after the endless loop loads the compiler's own files again, and nothing else.
      assert.deepEqual(requests.filter((request) => !/^GET \S+\/(compiler\/\S+|assets\/\S+\.(js|wasm)|react-preview-frame\.(html|js))$/.test(request)), []));
  })),

  ...[0, 1].map((half) => group("Every possible day", {}, async (page) => {
    for (const day of days.filter((_, index) => index % 2 === half)) {
      await check(`${day.map(({ id }) => id).join(", ")} can be on one day`, () => checkDay(page, day));
    }
  })),

  group("Coworkers' pull requests", { locale: "de-DE", timezoneId: "Pacific/Auckland" }, (page) => checkCoworkerRequests(page, content, check)),

  group("React", {}, async (page) => {
    const withoutHiddenTests = { ...bank, hiddenTests: {}, pageChecks: [{ path: "/customers/2", shows: ["Walter Lindqvist", "Open"], hides: ["N/A"] }] };
    await check("A page check looks at the text that the real page shows", async () => {
      assert.equal(await solves(page, fixed, withoutHiddenTests), true);
      assert.equal(await solves(page, filesWithAnswer(content, "mission-1", "pasted-na"), withoutHiddenTests), false);
      assert.equal(await solves(page, filesWithAnswer(content, "mission-1", "original"), withoutHiddenTests), false);
    });
    await check("The bank's React pages have no type errors, and one that a page check cannot see still stops the build", async () => {
      expectResult("The build", await page.evaluate((all) => window.compilerPage.test(all), fixed), { outcome: "passed" });
      const untyped = { ...fixed, [BANK.customerPage]: `${fixed[BANK.customerPage]}\nfunction formatDay(text) {\n  return text;\n}\n` };
      expectResult("The build", await page.evaluate((all) => window.compilerPage.test(all), untyped),
        { outcome: "did not compile", shows: ["TS7006: Parameter 'text' implicitly has an 'any' type"] });
      assert.equal(await solves(page, untyped, withoutHiddenTests), false);
    });
    await check("After startup, a build takes less than 3 seconds", async () => {
      const { milliseconds } = await buildFiles(page, fixed);
      assert.ok(milliseconds < 3000, `${milliseconds} ms`);
    });
  }),
  group("Database and pages", {}, async (page) => {
    await check("C# reads a change made in the page's SQLite database", async () => {
      await page.evaluate(() => window.compilerPage.query("UPDATE transactions SET amount_cents = amount_cents + 1 WHERE description = 'Bakery'"));
      expectResult("The build", await buildFiles(page, fixed), { outcome: "tests failed", shows: ["Expected: 1052.26  But was: 1052.27"] });
      await page.evaluate((sql) => window.compilerPage.reset(sql), bank.seedSql);
    });
    await check("A wrong column name in the SQL shows SQLite's own message", async () => {
      const files = replace(fixed, BANK.transactionRepository, "posted_at FROM", "posted_on FROM");
      expectResult("The build", await buildFiles(page, files), { outcome: "tests failed", shows: ["no such column: posted_on"] });
    });
    await check("C# can change only its own copy of the database", async () => {
      const files = replace(fixed, BANK.accountRepository, "return _database", `_database.Query("DELETE FROM transactions WHERE customer_id = 2"); return _database`);
      expectResult("The build", await buildFiles(page, files), { outcome: "passed" });
      assert.deepEqual((await page.evaluate(() => window.compilerPage.query("SELECT count(*) AS n FROM transactions WHERE customer_id = 2"))).rows, [[3]]);
    });
    await check("Every error of a broken file is listed with its line", async () => {
      const files = { ...fixed, [BANK.statement]: "public static class Statement\n{\n    int x = \"text\"\n}\n" };
      expectResult("The build", await buildFiles(page, files), { outcome: "did not compile", shows: ["Statement.cs(3,19): error CS1002: ; expected"] });
    });
    await check("A query that never ends is stopped, and changes nothing", async () => {
      const message = await page.evaluate(() => window.compilerPage.query(
        "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n) SELECT count(*) FROM n",
      ).then(() => "it ended", (error: Error) => error.message));
      assert.match(message, /still running after 5 seconds/);
      assert.deepEqual((await page.evaluate(() => window.compilerPage.query("SELECT count(*) FROM customers"))).rows, [[12]]);
    });

    await check("The bank's customer list opens", async () => {
      const response = await openPath(page, morning, "/customers");
      assert.ok(response.kind === "page", JSON.stringify(response));
      assert.equal(response.view, BANK.customerList);
      assert.deepEqual((response.data["customers"] as object[]).at(-1), { id: 11, name: "Yolanda Reyes", city: "Cedar Notch", branch: "Grain Exchange", phone: "555-0121", customerSince: 2008 });
    });
    await check("A customer with an open account crashes the page, and the trace names the player's file and line", async () => {
      const response = await openPath(page, morning, "/customers/2");
      assert.ok(response.kind === "crashed", JSON.stringify(response));
      assert.match(describeCrash(response.crash), /^InvalidOperationException: Nullable object must have a value\.\n[^]*at CustomerLookup\.Server\.Models\.AccountRow\.ClosingDate\(Account account\) in src\/CustomerLookup\.Server\/Models\/AccountRow\.cs:line 23\n   at CustomerLookup\.Server\.Models\.AccountRow\.\.ctor\(Account account\) in /);
    });
    await check("The fix makes that page say \"Open\"", async () => {
      const response = await openPath(page, fixed, "/customers/2");
      assert.ok(response.kind === "page" && JSON.stringify(response.data).includes('"closed":"Open"'), JSON.stringify(response));
    });
    await check("The October statement shows the wrong total of mission 2", async () => {
      const response = await openPath(page, morning, "/customers/3/statements/2015-10");
      assert.ok(response.kind === "page" && response.data["total"] === "$1,114.50", JSON.stringify(response));
    });
    await check("Pages that do not exist are not found", async () => {
      for (const path of ["/nothing", "/customers/99", "/customers/two", "/customers/3/statements/october", "/customers/99/statements/2015-10"]) {
        assert.equal((await openPath(page, fixed, path)).kind, "not found", path);
      }
    });
    await check("A page of code that does not compile shows the compiler's messages", async () => {
      const response = await openPath(page, replace(fixed, BANK.statement, "return inMonth", "return inYear"), "/customers");
      assert.ok(response.kind === "did not compile" && response.diagnostics.some(({ code }) => code === "CS0103"), JSON.stringify(response));
    });
    await check("A page with an endless loop is stopped, and the next page opens", async () => {
      const response = await openPath(page, replace(morning, BANK.accountRow, closingDate, `while (true) { }`), "/customers/2");
      assert.equal(response.kind, "stopped", JSON.stringify(response));
      assert.equal((await openPath(page, fixed, "/customers/2")).kind, "page");
    });
    await checkCompletion(page, check, morning);
  }),

  group("Projects", {}, (page) => checkProjects(page, check, fixed)),
  group("Packages", {}, (page) => checkPackages(page, check, fixed, content)),
  group("Review", {}, (page) => checkReview(page, check, content)),
  group("Review of the answers", {}, (page) => checkReviewOfAnswers(page, check, content)),
  group("Search", {}, (page) => checkSearch(page, check, fixed)),

  group("Limits", { breaksRuntime: true }, async (page) => {
    for (const [label, code, expected] of limits) {
      await check(`Limits, ${label} -> ${expected.outcome}, and the next build works`, async () => {
        expectResult("The build", await buildFiles(page, replace(morning, BANK.accountRow, closingDate, code)), expected);
        expectResult("The next build", await buildFiles(page, fixed), { outcome: "passed" });
      });
    }
    await check("The page never froze for longer than half a second", async () => {
      const freeze = await page.evaluate(() => window.compilerPage.longestFreeze());
      assert.ok(freeze < 500, `Longest freeze: ${freeze} ms`);
    });
  }),
]);

await site.close();
finish();
