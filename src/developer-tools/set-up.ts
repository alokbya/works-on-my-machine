// The first moment of a new game: the bank's code gets its history, and Build Mule has already had a bad evening.

import type { CommitId } from "../shared/computer.ts";
import { type Mission, startingFiles } from "../shared/formats/mission.ts";
import type { PersonId } from "../shared/people.ts";
import type { CommitInfo, GitObjects } from "./git/objects.ts";
import type { DeveloperState, MuleBuild } from "./state.ts";
import { coworker, describeSeconds, storySeconds } from "./story-date.ts";

interface OldCommit {
  readonly by: PersonId;
  readonly message: string;
  readonly when: number;
  /** Which files this commit adds. */
  adds(path: string): boolean;
}

const FIRST_BUILD = 1186;
const LAST_EVENING = storySeconds(16, 17 * 60 + 48);

/** The oldest commit first. The last one adds everything that no other commit has. */
const history: readonly OldCommit[] = [
  {
    by: "marcus",
    message: "Start the customer lookup again, this time as a solution",
    when: storySeconds(9, 10 * 60 + 12, 2),
    adds: (path) => !path.includes("/") || /(\.csproj|\/AssemblyInfo\.cs|\/packages\.config)$/.test(path),
  },
  {
    by: "marcus",
    message: "TP-0846: Read customers from the database",
    when: storySeconds(11, 15 * 60 + 40, 2),
    adds: (path) => /\/schema\.sql$|Core\/Customers\/|\/CustomerRepository(Tests)?\.cs$|TestDatabase|Tests\/App\.config$/.test(path),
  },
  {
    by: "marcus",
    message: "TP-0846: A server that starts, listens and says so",
    when: storySeconds(18, 11 * 60 + 5, 2),
    adds: (path) => /Server\/([^/]+$|Infrastructure\/|Controllers\/Customers|Models\/CustomerList)|AddressTests/.test(path),
  },
  {
    by: "sam",
    message: "TP-0852: Show all customers",
    when: storySeconds(24, 16 * 60 + 31, 2),
    adds: (path) => /Pages\/([^/]+$|components\/|pages\/CustomerList)/.test(path),
  },
  {
    by: "sam",
    message: "TP-0871: Show one customer, with the accounts from the archive",
    when: storySeconds(17, 14 * 60 + 2, 3),
    adds: (path) => /\/Accounts\/|AccountRepository|\/AccountRow|\/CustomerDetails|\/CustomerPage(\.tsx|Tests\.cs)$/.test(path),
  },
  {
    by: "marcus",
    message: "TP-0913: Monthly statements",
    when: storySeconds(2, 13 * 60 + 25, 6),
    adds: (path) => /\/Statements\/|TransactionRepository|\/Statement[^/]*\.tsx?$|Server\/.*\/Statement|-transactions\.sql$/.test(path),
  },
  {
    by: "sam",
    message: "TP-0958: Branches, and how much of the bank each one is",
    when: storySeconds(29, 10 * 60 + 48, 7),
    adds: (path) => /\/Branch[^/]*(\/|$)/.test(path),
  },
  {
    by: "sam",
    message: "TP-0987: One month for all customers on one page",
    when: storySeconds(3, 15 * 60 + 20, 9),
    adds: (path) => /\/Month[^/]*(\/|$)/.test(path),
  },
  {
    by: "sam",
    message: "TP-1009: What a wire costs, for the branches",
    when: storySeconds(15, 14 * 60 + 37, 9),
    adds: (path) => /\/Wire[^/]*(\/|$)/.test(path),
  },
  {
    by: "marcus",
    message: "TP-1015: Certificates, and what they earn in a month",
    when: storySeconds(21, 10 * 60 + 14, 9),
    adds: (path) => /\/Certificate[^/]*(\/|$)|\/InterestTests\.cs$|-certificates\.sql$/.test(path),
  },
  {
    by: "marcus",
    message: "TP-1022: The letters team writes down when we last talked to a customer",
    when: storySeconds(5, 9 * 60 + 50, 10),
    adds: (path) => path.endsWith("-last-contacted.sql"),
  },
  {
    by: "sam",
    message: "Test the October statement",
    when: storySeconds(3, 16 * 60 + 55),
    adds: () => true,
  },
];

/**
 * Commits the code of the day. The easy mission's failing test comes last, on the evening before. The test site runs the
 * commit before it, because the last one fails its tests.
 */
export async function writeHistory(git: GitObjects, missions: readonly Mission[]) {
  const all = startingFiles(missions);
  const commits: CommitInfo[] = [];
  let files: Record<string, string> = {};
  async function add(by: PersonId, message: string, when: number, adds: (path: string) => boolean): Promise<void> {
    const added = Object.entries(all).filter(([path]) => !(path in files) && adds(path));
    if (added.length > 0) {
      files = { ...files, ...Object.fromEntries(added) };
      const parents = commits.slice(-1).map(({ commit }) => commit);
      const author = coworker(by, when);
      commits.push({ commit: await git.commit(files, parents, message, author), parents, author, message });
    }
  }

  const failing = missions.find(({ failingTest }) => failingTest)?.failingTest;
  for (const { by, message, when, adds } of history) {
    await add(by, message, when, (path) => path !== failing?.file && adds(path));
  }
  if (failing) {
    await add(failing.author, failing.message, LAST_EVENING, () => true);
  }

  const master: CommitId = commits.at(-1)!.commit;
  const isRed = ({ commit }: CommitInfo) => failing !== undefined && commits.length > 1 && commit === master;
  const deployed = commits.findLast((commit) => !isRed(commit))!;
  const builds = commits.slice(-2).map((info, index): MuleBuild => ({
    number: FIRST_BUILD + index, commit: info.commit, author: info.author.name, message: info.message, pushed: describeSeconds(info.author.timestamp),
    startsAt: 0, endsAt: 0, status: isRed(info) ? "tests failed" : "passed", deployed: info === deployed, log: null,
  }));
  return {
    deployed: deployed.commit,
    state: {
      files: all,
      committed: all,
      branches: { master, origin: master, server: master },
      builds,
    } satisfies Partial<DeveloperState>,
  };
}
