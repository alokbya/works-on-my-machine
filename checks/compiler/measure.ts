// Prints how large the C# compiler is, how long it takes to start, and how long its answers take.
//   node src/developer-tools/compiler/build.ts && node checks/compiler/measure.ts
//
// Not part of `npm run check`, because the numbers depend on the computer and on what else it does. docs/compiler.md
// holds the last results.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { readMission, startingFiles } from "../../src/shared/formats/mission.ts";
import { BANK } from "../bank-files.ts";
import { openSite } from "../browser-page.ts";
import { projectFolder, readContent } from "../files.ts";
import { buildPage } from "./page.ts";

const VISITORS = 3;
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
const median = (numbers: readonly number[]) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)]!;
const summary = (numbers: readonly number[]) => `median ${Math.round(median(numbers))} ms, slowest ${Math.round(Math.max(...numbers))} ms`;

const folder = join(projectFolder, "public/compiler");
const files = readdirSync(folder).filter((name) => name !== "built-from.txt").map((name) => readFileSync(join(folder, name)));
const total = (sizes: readonly number[]) => sizes.reduce((sum, size) => sum + size, 0);
console.log(`Download of the compiler and .NET: ${megabytes(total(files.map((file) => file.length)))}, `
  + `gzip ${megabytes(total(files.map((file) => gzipSync(file, { level: 9 }).length)))}, `
  + `Brotli ${megabytes(total(files.map((file) => brotliCompressSync(file, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length)))}`);

const site = await openSite(await buildPage());
const bank = readMission(readContent(), "mission-1");
const starts: number[] = [];
const firstBuilds: number[] = [];
const laterBuilds: number[] = [];
const checks: number[] = [];
const suggestions: number[] = [];
for (let visitor = 0; visitor < VISITORS; visitor++) {
  const { page } = await site.visit(); // A new visitor has an empty cache.
  await page.goto(site.url);
  await page.evaluate((sql) => window.compilerPage.reset(sql), bank.seedSql);
  const times = await page.evaluate(async ([code, statement, accountRow]) => {
    const time = async (action: () => Promise<unknown>) => {
      const started = performance.now();
      await action();
      return performance.now() - started;
    };
    const { compilerPage } = window;
    const changed = (round: number) => ({ ...code, [statement]: `${code[statement]}// ${round}\n` });
    const start = await time(() => compilerPage.start());
    const first = await time(() => compilerPage.build(code));
    const builds: number[] = [];
    const checked: number[] = [];
    for (let round = 0; round < 15; round++) {
      builds.push(await time(() => compilerPage.build(changed(round))));
      checked.push(await time(() => compilerPage.check(changed(round + 100))));
    }
    // The player types "return account.C" in ClosingDate, and every letter changes the file.
    const suggested: number[] = [];
    const [above, below] = code[accountRow]!.split(/(?<=\n)(?= *return account\.ClosedOn)/) as [string, string];
    for (const typed of ["r", "re", "return a", "return ac", "return account.", "return account.C", "return account.Cl"]) {
      const files = { ...code, [accountRow]: `${above}            ${typed}\n${below}` };
      suggested.push(await time(() => compilerPage.complete(files, accountRow, above.split("\n").length, 13 + typed.length)));
    }
    return { start, first, builds, checked, suggested };
  }, [startingFiles([bank]), BANK.statement, BANK.accountRow] as const);
  starts.push(times.start);
  firstBuilds.push(times.first);
  laterBuilds.push(...times.builds);
  checks.push(...times.checked);
  suggestions.push(...times.suggested);
  await page.context().close();
}
await site.close();
console.log(`Ready after the page asks for it: ${summary(starts)}`);
console.log(`First build: ${summary(firstBuilds)}`);
console.log(`Later builds: ${summary(laterBuilds)}`);
console.log(`Looking for mistakes while the player types: ${summary(checks)}`);
console.log(`Suggestions: ${summary(suggestions)}`);
