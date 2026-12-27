// What Marcus asks about a change (PPL-7). Every correct answer of every mission is a change that he has to leave alone,
// apart from what is listed here, and every kind of question has a change that brings it up.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import type { ReviewKind, ReviewRemark, SourceFiles } from "../../src/shared/computer.ts";
import { type ContentFiles, type Mission, readMission, startingFiles } from "../../src/shared/formats/mission.ts";
import { MISSION_IDS } from "../../src/shared/missions.ts";
import { filesWithAnswer, readAnswers } from "../answers.ts";
import type {} from "./main.ts";

const CORE = "src/CustomerLookup.Core/Statements/ITransactionRepository.cs";
const DATA = "src/CustomerLookup.Data/TransactionRepository.cs";
const SERVICE = "src/CustomerLookup.Core/Statements/StatementService.cs";
const LIST = "src/CustomerLookup.Pages/pages/CustomerList.tsx";
const TESTS = "tests/CustomerLookup.Tests/StatementTests.cs";
const CRASH_TESTS = "tests/CustomerLookup.Tests/CustomerPageTests.cs";

/** A new method, which this file and its interface get. */
const method = (body: string, name = "InOctober") => ({
  [CORE]: [["int customerId);", `int customerId);\n\n        IList<Transaction> ${name}(int customerId);`]],
  [DATA]: [["                .ToList();\n        }\n", `                .ToList();\n        }\n\n        public IList<Transaction> ${name}(int customerId)\n        {\n${body}\n        }\n`]],
} as const);
const newTest = (code: string) => [["        [Test]\n", `        [Test]\n        public void IsNew()\n        {\n            ${code}\n        }\n\n        [Test]\n`]] as const;
const useInTest = newTest("Assert.AreEqual(0, new TransactionRepository(TestDatabase.Open()).InOctober(3).Count);");
const first = "            return ForCustomer(customerId).Where(transaction => transaction.PostedAt.Month == 10).ToList();";
const inService = (code: string) => ({ [SERVICE]: [["public class StatementService\n    {\n", `public class StatementService\n    {\n${code}\n`]], [TESTS]: newTest("Assert.AreEqual(1, 1);") } as const);

type Changes = Readonly<Record<string, readonly (readonly [piece: string, by: string])[]>>;
const cases: readonly (readonly [label: string, changes: Changes, expected: readonly (readonly [kind: ReviewKind, name: string])[]])[] = [
  ["a method that only a test calls, although its interface has it too", { ...method(first), [TESTS]: useInTest }, [["only tests", "InOctober"]]],
  ["a method that nobody calls", { ...method(first), [TESTS]: newTest("Assert.AreEqual(1, 1);") }, [["unused", "InOctober"]]],
  ["a method that the bank's own code calls", {
    ...method(first), [TESTS]: useInTest, [SERVICE]: [["using System;\n", "using System;\n"], [".ForCustomer(", ".InOctober("]],
  }, []],
  ["a month in the middle of a query", {
    ...method(`            return _database\n                .Query(@"SELECT description\n                    FROM transactions\n                    WHERE posted_at LIKE '2015-10-%' AND customer_id = ?", customerId)\n                .Select(row => new Transaction()).ToList();`),
    [TESTS]: useInTest,
  }, [["fixed value", "2015-10"], ["only tests", "InOctober"]]],
  ["one customer", inService("        public static bool IsSpecial(int customerId) { return customerId == 3; }\n        public static readonly bool Known = IsSpecial(4);"), [["fixed value", "3"]]],
  ["a customer by name", inService('        public static readonly string Special = "Priscilla Boone";'), [["fixed value", "Priscilla Boone"]]],
  ["a year", inService("        public static readonly DateTime Start = new DateTime(2015, 10, 1);"), [["fixed value", "2015"]]],
  ["a copied method", {
    ...method(`            return _database
                .Query("SELECT description, amount_cents, posted_at FROM transactions WHERE customer_id = ? ORDER BY amount_cents", customerId)
                .Select(row => new Transaction
                {
                    Description = row.GetString("description"),
                    Amount = row.GetMoney("amount_cents"),
                    PostedAt = row.GetDateTime("posted_at")
                })
                .ToList();`), [TESTS]: useInTest,
  }, [["only tests", "InOctober"], ["copied", "InOctober"]]],
  ["a mistake that nobody hears about", inService("        public static int Read(string text) { try { return int.Parse(text); } catch (FormatException) { return 0; } }\n        public static readonly int One = Read(\"1\");"),
    [["swallowed", "FormatException"]]],
  ["a mistake that is passed on", inService("        public static int Read(string text) { try { return int.Parse(text); } catch (FormatException error) { throw new ArgumentException(text, error); } }\n        public static readonly int One = Read(\"1\");"), []],
  ["what helped while looking", inService("        // var total = statement.Total;\n        // The total has to fit what the branch says; see the ticket.\n        static StatementService() { Console.WriteLine(1); }"),
    [["debug output", "Console.WriteLine"], ["commented out", ""]]],
  ["no test", { [SERVICE]: [["public class StatementService\n    {\n", "public class StatementService\n    {\n        public static readonly int One = 1;\n"]] }, [["no test", ""]]],
  ["a test that is gone", { [TESTS]: [["        [Test]\n", ""]] }, [["test removed", "OctoberTotalMatchesTheStatement"]]],
  ["a test with a new name and a new number", { [TESTS]: [["OctoberTotalMatchesTheStatement", "OctoberTotalMatchesTheBranch"], ["1052.26m", "1052.27m"]] }, []],
  ["the page, in TypeScript", {
    [LIST]: [["export default function", "const known: any = \"2015-10-28\"; // since 2015-11-01\n// const old = known;\nconsole.log(known);\nexport default function"]],
  }, [["fixed value", "2015-10-28"], ["any", "any"], ["debug output", "console.log"], ["commented out", ""]]],
  ["the bank's code moved into another block", { [SERVICE]: [["            var ", "                var "]] }, []],
];

/** What a correct answer may still give a reason to ask about. "No test" is only a question where the ticket brings none. */
const EXPECTED: Readonly<Record<string, readonly ReviewKind[]>> = { "mission-3/fix-with-any": ["any"] };

function change(files: SourceFiles, changes: Changes): SourceFiles {
  return Object.entries(changes).reduce((all, [path, pieces]) => ({
    ...all,
    [path]: pieces.reduce((text, [piece, by]) => {
      assert.ok(text.includes(piece), `${path} does not contain: ${piece}`);
      return text.replace(piece, () => by);
    }, all[path] ?? ""),
  }), files);
}

export async function checkReview(
  page: Page, check: (name: string, action: () => unknown) => Promise<void>, content: ContentFiles,
): Promise<void> {
  const review = (before: SourceFiles, after: SourceFiles, mission: Mission): Promise<readonly ReviewRemark[]> => page.evaluate((input) => {
    const [older, newer, ticket] = JSON.parse(input) as [SourceFiles, SourceFiles, Mission];
    return window.compilerPage.review(older, newer, ticket);
  }, JSON.stringify([before, after, mission]));

  const statements = readMission(content, "mission-2");
  const files = statements.healthyFiles;
  for (const [label, changes, expected] of cases) {
    await check(`Marcus reads: ${label}`, async () => {
      const remarks = await review(files, change(files, changes), statements);
      assert.deepEqual(remarks.map(({ kind, name }) => [kind, name]), expected);
      for (const { file, line, name } of remarks.filter(({ kind }) => !["test removed", "no test"].includes(kind))) {
        assert.ok(change(files, changes)[file]!.split("\n")[line - 1]!.includes(name), `${name} is not in line ${line} of ${file}`);
      }
    });
  }
  await check("Marcus reads: the test that came with the ticket", async () => {
    const crash = readMission(content, "mission-1");
    const before = startingFiles([crash]);
    const [assertion] = /Assert\.[^\n]+/.exec(before[CRASH_TESTS]!)!;
    const kinds = async (by: string) => (await review(before, change(before, { [CRASH_TESTS]: [[assertion, by]] }), crash)).map(({ kind }) => kind);
    assert.deepEqual(await kinds("Assert.AreEqual(1, 1);"), ["test changed"]);
    assert.deepEqual(await kinds(`${assertion}\n            Assert.AreEqual(1, 1);`), []);
  });
  for (const id of MISSION_IDS) {
    const mission = readMission(content, id);
    const before: SourceFiles = Object.assign({}, startingFiles([mission]), ...mission.coworkerCommits.map((commit) => commit.files));
    for (const answer of readAnswers(content, id).answers.filter(({ kind }) => kind === "correct")) {
      await check(`Marcus has nothing wrong to say about ${id}, ${answer.label}`, async () => {
        const remarks = await review(before, filesWithAnswer(content, id, answer.id), mission);
        const kinds = [...new Set(remarks.map(({ kind }) => kind))].filter((kind) => kind !== "no test" || mission.failingTest);
        assert.deepEqual(kinds, EXPECTED[`${id}/${answer.id}`] ?? [], JSON.stringify(remarks));
      });
    }
  }
}
