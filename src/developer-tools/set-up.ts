// The first moment of a new game: the bank's code gets its history, and Build Mule has already had a bad evening.

import type { CommitId } from "../shared/computer.ts";
import type { Mission } from "../shared/formats/mission.ts";
import type { PersonId } from "../shared/people.ts";
import type { CommitInfo, GitObjects } from "./git/objects.ts";
import type { DeveloperState, MuleBuild } from "./state.ts";
import { coworker, describeSeconds, storySeconds } from "./story-date.ts";

interface OldCommit {
  readonly by: PersonId;
  readonly message: string;
  readonly when: number;
  /** The files that this commit adds. The last commit adds all that are left. */
  adds(path: string): boolean;
}

const FIRST_BUILD = 1186;

const history: readonly OldCommit[] = [
  {
    by: "marcus",
    message: "Import the customer lookup from the old server",
    when: storySeconds(8, 14 * 60 + 20, 9),
    adds: (path) => !path.startsWith("tests/"),
  },
  {
    by: "sam",
    message: "Test the October statement",
    when: storySeconds(3, 16 * 60 + 55),
    adds: (path) => path.startsWith("tests/Statement"),
  },
  {
    by: "gwen",
    message: "TP-1042: Test what the customer page should say (fails for now)",
    when: storySeconds(16, 17 * 60 + 48),
    adds: () => true,
  },
];

/** Commits the starting code. The test site runs the commit before the last one, because the last one fails its tests. */
export async function writeHistory(git: GitObjects, { startingFiles }: Mission) {
  const commits: CommitInfo[] = [];
  let files: Record<string, string> = {};
  for (const { by, message, when, adds } of history) {
    const added = Object.entries(startingFiles).filter(([path]) => !(path in files) && adds(path));
    if (added.length > 0) {
      files = { ...files, ...Object.fromEntries(added) };
      const parents = commits.slice(-1).map(({ commit }) => commit);
      const author = coworker(by, when);
      commits.push({ commit: await git.commit(files, parents, message, author), parents, author, message });
    }
  }
  const master: CommitId = commits.at(-1)!.commit;
  const [deployed = commits.at(-1)!] = commits.slice(-2, -1);
  const builds = commits.slice(-2).map(({ commit, author, message }, index): MuleBuild => ({
    number: FIRST_BUILD + index, commit, author: author.name, message, pushed: describeSeconds(author.timestamp),
    startsAt: 0, endsAt: 0, status: commit === deployed.commit ? "passed" : "tests failed", deployed: commit === deployed.commit, log: null,
  }));
  return {
    deployed: deployed.commit,
    state: {
      files: startingFiles,
      committed: startingFiles,
      branches: { master, origin: master, server: master },
      builds,
    } satisfies Partial<DeveloperState>,
  };
}
