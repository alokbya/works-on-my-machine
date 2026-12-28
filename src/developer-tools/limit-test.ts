// Whether the player has written a test for the new limit of a ticket (`limitTest` in docs/mission-format.md).
//
// Nobody reads the test, because it can look like anything. Instead the limit moves by one step, up and down, and each time
// the player's own tests have to notice:
//
//   the limit in the code moves ──► a test fails, up and down ──► there is a test for the limit
//            │ no
//            ▼
//   the numbers in the tests move ► a test fails, up and down ──► there is one too
//
// The second way is for code that writes its limit in a form that MovedLimit.cs does not find, such as a text, and for tests
// that take the limit from the code.

import type { SourceFiles } from "../shared/computer.ts";
import type { Mission } from "../shared/formats/mission.ts";
import type { CSharp } from "./csharp/client.ts";

export interface LimitTools {
  readonly csharp: Pick<CSharp, "moveLimit" | "build">;
  freshDatabase(seedSql: string): Promise<Uint8Array>;
}

/** `files` is code that solves the ticket. True for every ticket that asks for no such test. */
export async function testsLimit({ csharp, freshDatabase }: LimitTools, files: SourceFiles, { limitTest, seedSql }: Mission): Promise<boolean> {
  if (!limitTest) {
    return true;
  }
  const { limit, step } = limitTest;
  const isNoticed = async (where: "code" | "tests") => {
    for (const by of [step, -step]) {
      const moved = await csharp.moveLimit(files, where, limit, by);
      const outcome = moved && (await csharp.build(moved, await freshDatabase(seedSql))).outcome;
      if (outcome !== "tests failed" && outcome !== "stopped") { // Code that does not compile says nothing about a test.
        return false;
      }
    }
    return true;
  };
  return await isNoticed("code") || isNoticed("tests");
}
