// Two versions of one package: the bank's project files decide which one its code gets. Then the test for a new limit
// (`limitTest` in docs/mission-format.md), which works by moving that limit.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { describeBuild } from "../../src/shared/build-text.ts";
import type { SourceFiles } from "../../src/shared/computer.ts";
import { type ContentFiles, readMission } from "../../src/shared/formats/mission.ts";
import { filesWithAnswer } from "../answers.ts";
import { BANK } from "../bank-files.ts";
import type {} from "./main.ts";

const [OLD, NEW] = ["1.4.2", "2.1.0"];

export async function checkPackages(page: Page, check: (name: string, action: () => unknown) => Promise<void>, files: SourceFiles, content: ContentFiles): Promise<void> {
  const inVersion = (version: string, ...paths: readonly string[]): SourceFiles =>
    ({ ...files, ...Object.fromEntries(paths.map((path) => [path, files[path]!.replaceAll(OLD!, version)])) });
  const updated = inVersion(NEW!, BANK.coreProject, BANK.corePackages);
  const build = async (code: SourceFiles) => {
    const result = await page.evaluate((all) => window.compilerPage.build(all), code);
    return { ...result, text: describeBuild(result) };
  };
  const line = files[BANK.wireFee]!.split("\n").findIndex((text) => text.includes(".UpTo(1000m")) + 1;
  const column = files[BANK.wireFee]!.split("\n")[line - 1]!.indexOf(".UpTo") + 2;
  const suggestions = async (code: SourceFiles) => new Map((await page.evaluate(([all, file, row, place]) =>
    window.compilerPage.complete(all, file, row, place), [code, BANK.wireFee, line, column] as const))!.map((found) => [found.name, found]));

  await check("Packages: another version in the project's files is another package, and back again", async () => {
    assert.equal((await build(files)).outcome, "passed");
    const { outcome, text, tests, diagnostics } = await build(updated);
    assert.equal(outcome, "tests failed", text);
    assert.equal(tests.filter(({ crash }) => crash).length, 2, text);
    assert.ok(diagnostics.some(({ code, file }) => code === "CS0618" && file === BANK.wireFee), text);
    assert.equal((await build(files)).outcome, "passed");
  });
  await check("Packages: files that do not fit together say how to repair them", async () => {
    for (const [code, message] of [
      [inVersion(NEW!, BANK.corePackages), "error PACK02: There is no folder packages\\Rungs.1.4.2, because packages.config asks for Rungs 2.1.0."],
      [inVersion(NEW!, BANK.coreProject), "error PACK02: There is no folder packages\\Rungs.2.1.0, because packages.config asks for Rungs 1.4.2."],
      [inVersion("2.0.5", BANK.coreProject, BANK.corePackages), "packages.config(3,32): error PACK01: Packhouse has no Rungs 2.0.5. It has 1.4.2 and 2.1.0."],
    ] as const) {
      const { outcome, text } = await build(code);
      assert.equal(outcome, "did not compile");
      assert.ok(text.includes(message), text);
    }
  });
  await check("Packages: suggestions and descriptions come from the version in use, with what its author wrote", async () => {
    const [before, after] = [await suggestions(files), await suggestions(updated)];
    assert.deepEqual([...before.keys()].slice(0, 4), ["Count", "Find", "Otherwise", "UpTo"]);
    assert.deepEqual([...after.keys()].slice(0, 7), ["Above", "Find", "From", "Otherwise", "TryFind", "Until", "UpTo"]);
    assert.deepEqual([...after.values()].filter(({ outdated }) => outdated).map(({ name }) => name), ["Otherwise", "UpTo"]);
    assert.ok([...before.values()].every(({ outdated }) => !outdated));
    assert.ok([...after.values()].slice(0, 7).every(({ documentation }) => documentation));
    const describe = (code: SourceFiles) => page.evaluate(([all, file, row, place]) => window.compilerPage.describeName(all, file, row, place), [code, BANK.wireFee, line, column + 1] as const);
    assert.doesNotMatch((await describe(files))!.documentation, /Outdated/);
    assert.match((await describe(updated))!.documentation, /\n\nOutdated\. /);
  });

  const mission = readMission(content, "mission-7");
  const fix = filesWithAnswer(content, "mission-7", "fix");
  const solves = (changes: Readonly<Record<string, readonly [piece: string, by: string]>>) => {
    const code = { ...fix };
    for (const [path, [piece, by]] of Object.entries(changes)) {
      assert.ok(code[path]!.includes(piece), `${path} does not contain: ${piece}`);
      code[path] = code[path]!.replace(piece, () => by);
    }
    return page.evaluate((input) => {
      const [all, wanted] = JSON.parse(input);
      return window.compilerPage.solves(all, wanted);
    }, JSON.stringify([code, mission]));
  };
  const [end, below, above] = ["Until(50000m)", "Assert.AreEqual(40m, WireFee.For(49999.99m));", "Assert.AreEqual(null, WireFee.For(50000m));"];
  await check("A test for the limit counts however the limit is written", async () => {
    for (const [name, code] of Object.entries({
      "as a calculation": "Until(5 * 10 * 1000)", "as a calculation with the last number before it": "Until(49999.99m + 0.01m)",
      "as a text": 'Until(decimal.Parse("50000"))', "as a number of cents": "Until(5000000 / 100m)",
    })) {
      assert.equal(await solves({ [BANK.wireFee]: [end!, code] }), true, name);
    }
  });
  await check("A test for the limit counts whatever the test looks like", async () => {
    const loop = "for (var cents = 4999998; cents <= 5000001; cents++)\n            {\n                Assert.AreEqual(cents < 5000000, WireFee.For(cents / 100m).HasValue);\n            }";
    assert.equal(await solves({ [BANK.wireFeeTests]: [`${below}\n            ${above}`, loop] }), true);
    const onlyOne = 'Assert.AreEqual("40 and nothing", WireFee.For(49999.99m) + " and " + (WireFee.For(50000m) == null ? "nothing" : "something"));';
    assert.equal(await solves({ [BANK.wireFeeTests]: [`${below}\n            ${above}`, onlyOne] }), true);
  });
  await check("A test that knows only one side of the limit, or none, does not count", async () => {
    for (const by of [`${below}\n`, above!, "Assert.AreEqual(null, WireFee.For(50001m));", "Assert.AreEqual(50000m, 49999.99m + 0.01m);"]) {
      assert.equal(await solves({ [BANK.wireFeeTests]: [`${below}\n            ${above}`, by] }), "untested", by);
    }
  });
}
