import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { placeOfTest, testsAt, testsIn } from "./tests-in-code.ts";

const code = `using ThirdPrairie.Testing;

namespace Bank.Tests
{
    // [Test] in a comment is nothing.
    public class DayTests
    {
        private const string Text = "class Fake { [Test] public void Wrong() { } }";

        [Test]
        public void Adds()
        {
            if (Text.Contains("}"))
            {
                Assert.AreEqual('{', '{');
            }
        }

        public void Helper()
        {
        }

        [Test]
        public void Short() => Assert.AreEqual(1, Add(0, 1));

        [Slow, Test()]
        [Owner("Alex")]
        public static void InAHurry(
        )
        {
            var path = @"C:\\";
        }
    }

    public class Rows
    {
        [TestData] public void NoTest() { }
    }

    public class MoreTests
    {
        [Test] public void Last() { }
    }
}
`;
const lineOf = (text: string) => code.split("\n").findIndex((line) => line.includes(text)) + 1;

describe("the tests in a file", () => {
  it("finds each test in its class", () => {
    expect(testsIn(code).map(({ name, tests }) => [name, tests.map((test) => test.name)])).toEqual([
      ["DayTests", ["Adds", "Short", "InAHurry"]], ["MoreTests", ["Last"]],
    ]);
  });

  it.each([
    ["[Test]\n", null, null],
    ["private const", null, "DayTests"],
    ["public void Adds", "DayTests.Adds", "DayTests"],
    ["Assert.AreEqual('{'", "DayTests.Adds", "DayTests"],
    ["Helper", null, "DayTests"],
    ["Short", "DayTests.Short", "DayTests"],
    ["[Slow, Test()]", "DayTests.InAHurry", "DayTests"],
    ["var path", "DayTests.InAHurry", "DayTests"],
    ["public class Rows", null, null],
    ["NoTest", null, null],
    ["Last", "MoreTests.Last", "MoreTests"],
  ])("knows what is at %j", (text, test, testClass) => {
    expect(testsAt(testsIn(code), text === "[Test]\n" ? 1 : lineOf(text))).toEqual({ test, testClass });
  });

  it("includes the line with [Test] and the last bracket, and not the empty line after it", () => {
    const [adds] = testsIn(code)[0]!.tests;
    expect(adds).toMatchObject({ line: lineOf("void Adds"), column: 21, from: lineOf("void Adds") - 1, to: lineOf("Helper") - 2 });
  });

  it("still finds a test that the player is writing", () => {
    expect(testsIn("class HalfTests {\n [Test]\n public void Open() {\n  var text = \"no end\n").flatMap(({ tests }) => tests)).toMatchObject([{ name: "Open", from: 2, to: 5 }]);
  });

  it("finds every test of the bank", () => {
    const path = "tests/CustomerLookup.Tests/CustomerPageTests.cs";
    const files = { [path]: readFileSync(join(import.meta.dirname, "../../../content/codebases/bank/code", path), "utf8").replaceAll("\r\n", "\n"), "tests/DayTests.cs": code };
    expect(testsIn(files[path]!).flatMap(({ tests }) => tests)).toHaveLength(files[path]!.split("[Test]").length - 1);
    expect(placeOfTest(files, "CustomerPageTests.OpenAccountShowsOpen")).toMatchObject({ file: path, column: 21 });
    expect(placeOfTest(files, "DayTests.Last")).toBeNull();
    expect(placeOfTest(files, "MoreTests.Last")).toMatchObject({ file: "tests/DayTests.cs", line: lineOf("Last") });
  });
});
