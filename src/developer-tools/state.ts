// What this folder saves with the game, next to Git's objects and the database in its own files.

import type { BuildOutcome, CommitId, CSharpBuild, SourceFiles } from "../shared/computer.ts";
import type { Remark } from "../shared/coworker-requests.ts";
import { HOME, REPO_FOLDER } from "../shared/disk.ts";
import type { MissionFile } from "../shared/formats/mission.ts";
import type { MissionId } from "../shared/missions.ts";
import type { StoryMinutes } from "../shared/time.ts";
import { type BranchRefs, newBranchRefs } from "./branches.ts";
import type { Decisions } from "./git/conflicts.ts";
import type { PullRequest } from "./pull-requests.ts";
import type { GitAnswer } from "./repository.ts";
import type { FoundList } from "./studio/code-search.ts";
import type { Visits } from "./studio/visits.ts";

/** A build of one push in Build Mule. */
export interface MuleBuild {
  readonly number: number;
  readonly commit: CommitId;
  /** PC-11: the branch that was pushed. Missing for master, the only one that goes to the test site. */
  readonly branch?: string;
  /** PC-11: the ticket that the change is for. Missing when it is a coworker's, and on days from before branches. */
  readonly mission?: MissionId;
  readonly author: string;
  readonly message: string;
  /** When it was pushed, as text: "Tue 10:42 am". */
  readonly pushed: string;
  readonly startsAt: StoryMinutes;
  readonly endsAt: StoryMinutes;
  readonly status: "waiting" | "running" | BuildOutcome;
  readonly deployed: boolean;
  /** Null until the build has finished. The builds from before today get theirs once the compiler is ready. */
  readonly log: string | null;
}

/** What the last Build or Run tests in Studio said. */
export interface StudioResult {
  readonly kind: "build" | "tests";
  readonly at: StoryMinutes;
  readonly build: CSharpBuild;
  /** `fingerprint` of the code that was built, to see whether the result is still about the code on the screen. */
  readonly code: string;
  /** The tests that the player wanted to run: one as "DayTests.Adds", or a whole class as "DayTests". Missing: all of them. */
  readonly only?: readonly string[];
}

/**
 * The `fingerprint` of the code that passed the last complete run. A test that runs alone and passes changes nothing
 * about that, and one that fails takes it away.
 */
export const passedCode = ({ result, passed }: Pick<StudioState, "result" | "passed">): string | null =>
  passed !== undefined ? passed : result?.build.outcome === "passed" && !result.build.skipped ? result.code : null;

export interface StudioState {
  /** Open files, from left to right. */
  readonly tabs: readonly string[];
  readonly active: string | null;
  readonly side: "files" | "search" | "git" | "packages";
  /** Where the player has been in the code, for Back and Forward. Missing until the first file. */
  readonly visits?: Visits;
  /** The folders that are open in the list of files. Missing until the player opens or closes one. */
  readonly folders?: readonly string[];
  /** What the player searched for last, in all files. */
  readonly search?: string;
  /** The changed file whose old and new text are shown next to each other, instead of the editor. */
  readonly compared: string | null;
  /** The file whose conflicts are shown next to each other, instead of the editor. */
  readonly merging: string | null;
  readonly panel: "output" | "problems" | "tests" | "found";
  /** What the last search for a name in the code found, such as all references. Missing until the first one. */
  readonly found?: FoundList;
  /** The commit message that the player is writing. */
  readonly message: string;
  /** What Git said last, in plain words. */
  readonly gitSaid: Pick<GitAnswer, "text" | "good" | "next"> | null;
  readonly result: StudioResult | null;
  /** `passedCode` after the last run. Missing until the first one, and on days from before a test could run alone. */
  readonly passed?: string | null;
}

/** One command in Rash, and what it printed. */
export interface TerminalEntry {
  readonly prompt: { readonly path: string; readonly branch: string | null };
  readonly line: string;
  readonly text: string;
}

/** Rash's window. It stays as it was when the player closes the window or reloads the page. */
export interface TerminalState {
  readonly entries: readonly TerminalEntry[];
  /** Earlier commands, for the arrow keys. `clear` leaves them alone. */
  readonly lines: readonly string[];
  /** The folder that the player is in. */
  readonly folder: string;
  /** A folder below the home folder that the player opened in Rash from somewhere else. Rash goes there next. */
  readonly goTo?: string;
}

export const NEW_TERMINAL: TerminalState = { entries: [], lines: [], folder: `${HOME}/${REPO_FOLDER}` };

type Trigger = MissionFile["coworkerCommits"][number]["when"]["after"];

export interface DeveloperState {
  /** False until a new game has the bank's code and database. */
  readonly ready: boolean;
  /** The bank's code as the player has it now. */
  readonly files: SourceFiles;
  /** The files of the last commit, to see what changed since. */
  readonly committed: SourceFiles;
  /**
   * Git's staging area, which only the terminal uses: all files as its next commit would hold them. A file with
   * conflicts stays out until `git add`. Null when nothing is staged. Saves from before the terminal do not have it.
   */
  readonly staged?: SourceFiles | null;
  readonly branches: {
    /** The player's last commit. */
    readonly master: CommitId;
    /** The server's last commit, as far as the player's computer knows: after the last push or pull. */
    readonly origin: CommitId;
    /** The server's last commit. A coworker can push at any time. */
    readonly server: CommitId;
  };
  /**
   * PC-11: every other branch, and the one that the player works on (branches.ts). A day with this has a protected
   * master. Days from before it do not have it, and there the player pushes to master.
   */
  readonly refs?: BranchRefs;
  /** PC-11: the oldest one first (pull-requests.ts). */
  readonly requests?: readonly PullRequest[];
  /** PC-14: what the player has marked in the coworkers' pull requests and not sent yet. Missing until the first remark. */
  readonly reviewDrafts?: Readonly<Record<string, readonly Remark[]>>;
  /** PC-11: Wednesday's standup can begin, because Marcus has read what was left. */
  readonly morningIsOver?: boolean;
  /**
   * A pull that left conflicts. `theirs` is the server's commit, and the player's files hold Git's marks until every
   * conflict is decided. The next commit ends the merge. `decisions` is what the player chose on the screen for
   * conflicts (studio/MergeScreen.tsx), by file.
   */
  readonly merge: {
    readonly theirs: CommitId;
    readonly conflicts: readonly string[];
    readonly decisions: Readonly<Record<string, Decisions>>;
    /** PC-11: the name of what comes in, such as "origin/master", and Git's message for the merge. */
    readonly from?: string;
    readonly message?: string;
  } | null;
  readonly builds: readonly MuleBuild[];
  /** When things first happened in each mission, for the coworkers' commits. */
  readonly heard: Readonly<Partial<Record<MissionId, Readonly<Partial<Record<Trigger, StoryMinutes>>>>>>;
  /** Coworkers' commits that are on the server, as "mission-3/branch-column". */
  readonly coworkerPushes: readonly string[];
  /** Tickets whose solution Marcus has read (review.ts). Missing until the first one. */
  readonly reviewed?: readonly MissionId[];
  readonly studio: StudioState;
  readonly rowkeeper: { readonly sql: string; readonly table: string | null };
  /** Missing until the player uses Rash. */
  readonly terminal?: TerminalState;
  /**
   * What the player has built, such as "src/CustomerLookup.Data/bin/Release/CustomerLookup.Data.dll", with the version of
   * the code in it (`versionOf` in projects.ts). Rash shows these files, and Git ignores them. Missing until the first build.
   */
  readonly outputs?: Readonly<Record<string, string>>;
  /** The player's files outside of the bank's code, such as "Documents/notes.txt" (disk.ts). Missing until the first one. */
  readonly home?: SourceFiles;
  /** Folders with nothing in them, below the home folder, also "customer-lookup/src/Ideas". Missing until one changes. */
  readonly folders?: readonly string[];
}

export const newDeveloperState = (): DeveloperState => ({
  ready: false,
  files: {},
  committed: {},
  staged: null,
  branches: { master: "", origin: "", server: "" },
  refs: newBranchRefs(),
  requests: [],
  merge: null,
  builds: [],
  heard: {},
  coworkerPushes: [],
  studio: { tabs: [], active: null, side: "files", compared: null, merging: null, panel: "output", message: "", gitSaid: null, result: null },
  rowkeeper: { sql: "", table: null },
});

/** Open when Studio starts for the first time. Their projects are closed, so that the whole solution fits on the screen. */
export const FIRST_OPEN_FOLDERS: readonly string[] = ["src", "tests"];

/** A short text that changes when the code changes. */
export function fingerprint(files: SourceFiles): string {
  let hash = 0;
  for (const text of Object.entries(files).sort().flat()) {
    for (let index = 0; index < text.length; index++) {
      hash = (Math.imul(hash, 31) + text.charCodeAt(index)) | 0;
    }
  }
  return hash.toString(36);
}

/** The staging area, also when nothing is staged. */
export function stagedFiles({ staged, files, committed, merge }: DeveloperState): SourceFiles {
  return staged ?? (merge ? without(files, merge.conflicts) : committed);
}

export const without = (files: SourceFiles, paths: readonly string[]): SourceFiles =>
  Object.fromEntries(Object.entries(files).filter(([path]) => !paths.includes(path)));

/** The files that differ from the last commit, in alphabetical order. */
export function changedFiles({ files, committed }: Pick<DeveloperState, "files" | "committed">): { path: string; change: "changed" | "new" | "deleted" }[] {
  return [...new Set([...Object.keys(files), ...Object.keys(committed)])].sort()
    .filter((path) => files[path] !== committed[path])
    .map((path) => ({ path, change: !(path in committed) ? "new" : !(path in files) ? "deleted" : "changed" }));
}
