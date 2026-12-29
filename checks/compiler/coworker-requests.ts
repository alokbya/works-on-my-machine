// Runs the code of the coworkers' pull requests (PC-14). The texts of a pull request say whether its code is right, and this
// finds out whether they are true. It compiles every version with the rest of its program from answers/program, runs the
// tests that the pull request brings, and then the proof in answers/. The names of the checks give nothing away.

import assert from "node:assert/strict";
import type { Page } from "playwright-core";
import { describeBuild } from "../../src/shared/build-text.ts";
import type { SourceFiles } from "../../src/shared/computer.ts";
import { COWORKER_REQUESTS_FOLDER, readCoworkerRequest } from "../../src/shared/formats/coworker-request.ts";
import { type ContentFiles, filesIn } from "../../src/shared/formats/mission.ts";
import { coworkerRequestIds, type Proof } from "../coworker-request-format.ts";
import type {} from "./main.ts";

/** Why the proof does not accept this version, or null. */
async function findFault(page: Page, version: SourceFiles, answers: SourceFiles): Promise<string | null> {
  const proof = filesIn("proof", answers);
  if (Object.keys(proof).length > 0) {
    const code = Object.fromEntries(Object.entries(version).filter(([path]) => !path.startsWith("tests/")));
    const build = await page.evaluate((all) => window.compilerPage.build(all), { ...code, ...proof });
    assert.ok(build.outcome === "passed" || build.outcome === "tests failed", describeBuild(build));
    if (build.outcome === "tests failed") {
      return describeBuild(build);
    }
  }
  const { pages } = JSON.parse(answers["proof.json"] ?? '{ "pages": [] }') as Proof;
  for (const { path, inOrder } of pages) {
    const text = await page.evaluate(([all, address]) => window.compilerPage.showPage(all, address), [version, path] as const);
    let at = 0;
    for (const part of inOrder) {
      at = text.indexOf(part, at);
      if (at < 0) {
        return `${path} does not show ${inOrder.join(", ")} in this order, but: ${text}`;
      }
    }
  }
  return null;
}

export async function checkCoworkerRequests(page: Page, content: ContentFiles, check: (name: string, action: () => Promise<void>) => Promise<void>): Promise<void> {
  for (const id of coworkerRequestIds(content)) {
    const request = readCoworkerRequest(content, id);
    const answers = filesIn(`${COWORKER_REQUESTS_FOLDER}/${id}/answers`, content);
    const program = filesIn("program", answers);
    const versions = [request.after, ...request.mistake ? [request.mistake.corrected] : []].map((version) => ({ ...program, ...version }));
    await page.evaluate((sql) => window.compilerPage.reset(sql), answers["seed.sql"] ?? "CREATE TABLE empty (id INTEGER);");
    await check(`${id}: the code compiles, and its own tests pass`, async () => {
      for (const version of versions) {
        const build = await page.evaluate((all) => window.compilerPage.test(all), version);
        // Without any test, a build does not count as passed.
        assert.ok(build.outcome === "passed" || build.outcome === "tests failed" && build.tests.length === 0, describeBuild(build));
      }
    });
    await check(`${id}: what the coworkers write about it is true`, async () => {
      const faults: (string | null)[] = [];
      for (const version of versions) {
        faults.push(await findFault(page, version, answers));
      }
      assert.equal(faults.pop(), null);
      assert.ok(faults.every((fault) => fault !== null));
    });
  }
}
