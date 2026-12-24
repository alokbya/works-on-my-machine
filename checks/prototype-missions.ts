// Writes missions 1 and 2 from the step 1 prototype in the real mission format, in memory only.
// This proves that the format can hold them. Step 3 and step 5 write the real files, and then this file can go.

import type { AnswersFile, ContentFiles, MissionFile } from "../src/shared/formats/mission.ts";
import { readFolder } from "./files.ts";

interface PrototypeMission {
  readonly files: Record<string, string>;
  readonly versions: Record<string, {
    readonly label: string;
    readonly files: Record<string, string>;
    readonly expect: AnswersFile["answers"][number]["build"] & { readonly text?: readonly string[] };
  }>;
}

type Kind = AnswersFile["answers"][number]["kind"];
/** What INTENT.md adds to the prototype: the id and kind of each answer, and what the hidden tests say. */
type Judgement = readonly [id: string, kind: Kind, hiddenTestsShow?: string];

const judgements: Record<"mission1" | "mission2", Record<string, Judgement>> = {
  mission1: {
    original: ["original", "start", "InvalidOperationException: Nullable object must have a value."],
    fix: ["fix", "correct"],
    fixWithHasValue: ["fix-with-has-value", "correct"],
    fixWithFormatting: ["fix-with-formatting", "correct"],
    wrongNotAvailable: ["pasted-na", "wrong", 'Expected: "Open"  But was: "N/A"'],
    wrongDefaultValue: ["default-value", "wrong", 'Expected: "Open"  But was: "Jan 1, 0001"'],
  },
  mission2: {
    original: ["original", "start", "Expected: 1052.26  But was: 1114.50"],
    originalUpdatedTest: ["original-updated-test", "step", "Expected: 1052.26  But was: 1114.50"],
    fixOldTest: ["old-test", "step"],
    fix: ["fix", "correct"],
    fixWithDate: ["fix-with-date", "correct"],
    wrongShopNames: ["pasted-unrenamed", "wrong"],
    shopNamesChanged: ["pasted-renamed", "correct"],
    wrongMinutes: ["last-minute", "wrong", "Expected: 1052.26  But was: 1072.25"],
    wrongNextMidnight: ["first-of-next-month", "wrong", "Expected: 1052.26  But was: 552.26"],
  },
};

const repositoryPath = (name: string) => name.endsWith("Tests.cs") ? `tests/${name}` : name;

function writeMission(id: string, prototype: PrototypeMission, judged: Record<string, Judgement>, startsFrom: AnswersFile["startsFrom"]) {
  const files: Record<string, string> = {};
  const { original, fix } = prototype.versions;
  for (const [name, text] of Object.entries({ ...prototype.files, ...original!.files })) {
    files[`codebases/bank/code/${repositoryPath(name)}`] = text;
  }
  const [testName, testText] = Object.entries({ ...prototype.files, ...fix!.files }).find(([name]) => name.endsWith("Tests.cs"))!;
  files[`missions/${id}/hidden-tests/${testName}`] = testText;

  const answers = Object.entries(prototype.versions).map(([versionId, version]): AnswersFile["answers"][number] => {
    const [answerId, kind, hiddenTestsShow] = judged[versionId]!;
    const { outcome, text = [] } = version.expect;
    if (kind !== "start") {
      for (const [name, changed] of Object.entries(version.files)) {
        files[`missions/${id}/answers/${answerId}/${repositoryPath(name)}`] = changed;
      }
    }
    return {
      id: answerId,
      label: version.label,
      kind,
      build: { outcome, shows: [...text] },
      ...outcome === "did not compile" ? {} : {
        hiddenTests: hiddenTestsShow ? { outcome: "tests failed", shows: [hiddenTestsShow] } : { outcome: "passed" },
      },
    };
  });
  const mission: MissionFile = {
    format: 1,
    title: id,
    codebase: "bank",
    ticket: { number: id, from: "gwen", subject: id, body: id },
    problemSeenWhen: [{ event: "site/page-opened", path: "/customers/2" }],
    hints: ["1", "2", "3"],
    clues: ["1"],
    messages: [],
    coworkerCommits: [],
    pageChecks: [],
  };
  files[`missions/${id}/mission.json`] = JSON.stringify(mission);
  files[`missions/${id}/answers.json`] = JSON.stringify({ format: 1, startsFrom, answers } satisfies AnswersFile);
  return files;
}

export async function readPrototypeMissions(): Promise<ContentFiles> {
  const path = "../prototype/web/missions.js";
  const { missions } = await import(path) as { missions: Record<string, PrototypeMission> };
  return {
    "codebases/bank/seed.sql": readFolder("prototype/web")["seed.sql"]!,
    ...writeMission("mission-1", missions["mission1"]!, judgements.mission1, null),
    ...writeMission("mission-2", missions["mission2"]!, judgements.mission2, { mission: "mission-1", answer: "fix" }),
  };
}
