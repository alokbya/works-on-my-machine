// The computer's tools, and the services that one folder provides and others use.
// Everything here runs in the player's own browser (firm rule 1).

import type { Disk } from "./disk.ts";

export const TOOL_IDS = [
  "studio", // Lanternworks Studio
  "rowkeeper",
  "build-mule",
  "browser", // Lookabout, Heap Underflow, the rest of the invented web, and the bank's test site
  "chat", // Deskside
  "mail",
  "tickets",
  "terminal",
  "notepad", // Blotter
  "files",
  "music", // Hold Music
] as const;
export type ToolId = (typeof TOOL_IDS)[number];

/** Name of a file in the bank's code, such as "tests/StatementTests.cs", and its text. */
export type SourceFiles = Readonly<Record<string, string>>;

export type CommitId = string;

/** Data that can travel between C#, the page and the sandboxed frame. */
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };

/** One message from the C# or TypeScript compiler, in the compiler's own words (PC-2). Lines and columns start at 1. */
export interface Diagnostic {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly severity: "error" | "warning";
  readonly code: string;
  readonly message: string;
}

/** An exception in the bank's code. `stackTrace` names the player's own files and lines. */
export interface Crash {
  readonly exception: string;
  readonly message: string;
  readonly stackTrace: string;
}

export interface TestResult {
  readonly name: string;
  readonly crash: Crash | null;
  /** What the test printed. */
  readonly output: string;
}

export const BUILD_OUTCOMES = ["passed", "tests failed", "did not compile", "stopped"] as const;
/** "stopped" means that the code ran for too long, or broke the .NET runtime. */
export type BuildOutcome = (typeof BUILD_OUTCOMES)[number];

export interface CSharpBuild {
  readonly outcome: BuildOutcome;
  /** What each project became, such as "CustomerLookup.Data.dll". Days from before the bank's code had projects have none. */
  readonly projects?: readonly string[];
  readonly diagnostics: readonly Diagnostic[];
  /** Empty unless the code compiled and its tests ran to the end. */
  readonly tests: readonly TestResult[];
  /**
   * How many tests did not run, because the player wanted only some of them. Then "passed" says nothing about the others.
   * Missing after a run of all tests.
   */
  readonly skipped?: number;
  /** Why the build was stopped. */
  readonly reason: string | null;
  readonly milliseconds: number;
}

/** What Marcus can ask about a change (PPL-7), from the most to the least important. */
export const REVIEW_KINDS = [
  "test changed", // The failing test that came with the ticket
  "test removed",
  "swallowed", // A catch that hides a mistake
  "fixed value", // A customer or a date from the ticket
  "passes anyway", // A new test that does not notice when the fix is missing
  "only tests", // A new method that only tests call
  "copied",
  "no test",
  "note", // A new file that is no code, such as the player's own notes
  "not run", // A new line that no test reaches
  "any", // The type that turns the type checker off
  "unused",
  "debug output",
  "commented out",
] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];

/** One place in the player's change. */
export interface ReviewRemark {
  readonly kind: ReviewKind;
  readonly file: string;
  readonly line: number;
  /** The method, the test, or the value. Empty when there is nothing to name. */
  readonly name: string;
  /** For a copy: the method that it is a copy of. */
  readonly other: string;
}

/** The data of one page of the bank's app. Each field becomes a prop of the component that draws the page. */
export type PageData = { readonly [prop: string]: Json };

/** What the bank's app answers when someone opens one of its pages. `output` is what the server printed, if it ran. */
export type SiteResponse = { readonly output?: string } & (
  /**
   * `view` is the TSX file that draws the page, such as "src/CustomerLookup.Pages/pages/CustomerList.tsx". Its default
   * export is a React component.
   * docs/mission-format.md says what that file may import.
   */
  | { readonly kind: "page"; readonly view: string; readonly data: PageData }
  | { readonly kind: "not found" }
  | { readonly kind: "crashed"; readonly crash: Crash }
  | { readonly kind: "did not compile"; readonly diagnostics: readonly Diagnostic[] }
  | { readonly kind: "stopped"; readonly reason: string }
);

export interface Completion {
  readonly name: string;
  readonly kind: "type" | "method" | "property" | "variable" | "keyword";
  /** The declaration, such as "DateTime DateTime.AddDays(double value)". */
  readonly signature: string;
  /** What the code or a library says about it, as plain text. Missing if nobody wrote anything. */
  readonly documentation?: string;
  /** Its library wants to get rid of this name, and `documentation` says what to use instead. */
  readonly outdated?: true;
}

/**
 * The C# compiler in its background worker. Provided by Developer tools. docs/compiler.md explains the choice.
 * Every call takes all files and its own copy of the database, so no call depends on an earlier one.
 */
export interface CSharpCompiler {
  /**
   * Starts the download (DAY-2) and resolves when the compiler is ready. Calling it again waits for the same download.
   * Rejects if the download fails. The next call then tries again.
   */
  start(): Promise<void>;
  /** Compiles the files and runs every test in them. */
  build(files: SourceFiles, database: Uint8Array): Promise<CSharpBuild>;
  /** Opens one page of the bank's app, such as "/customers/2". */
  openPage(files: SourceFiles, database: Uint8Array, path: string): Promise<SiteResponse>;
  /** Names that are valid at a position in one file. Ordinary code completion, without AI (firm rule 2). */
  complete(files: SourceFiles, file: string, line: number, column: number): Promise<readonly Completion[]>;
}

export type SqlValue = string | number | null;

export interface QueryResult {
  readonly columns: readonly string[];
  readonly rows: readonly (readonly SqlValue[])[];
}

/** The bank's SQLite database, which the page owns. Provided by Developer tools, which also fills it for a new game. */
export interface BankDatabase {
  /** Runs one SQL statement. Throws an Error with SQLite's own message (PC-2). */
  query(sql: string, values?: readonly SqlValue[]): Promise<QueryResult>;
  /** The whole database as bytes, for the C# compiler. */
  copy(): Promise<Uint8Array>;
}

/**
 * The bank's Git repository. Provided by Developer tools. Only what other folders need is here: the starting code,
 * coworkers' commits, committing, pushing, pulling and conflicts stay inside that folder.
 */
export interface Repository {
  readonly work?: import("./work.ts").WorkFeed;
  /** The files as the player has them now, saved or not committed. */
  workingFiles(): Promise<SourceFiles>;
  filesAt(commit: CommitId): Promise<SourceFiles>;
}

export interface RenderedPage {
  /** All text that the page shows. Empty when it crashed. */
  readonly text: string;
  /** What the player's React code threw, or that it ran for too long. */
  readonly error: string | null;
}

/** What a compiler knows about a name in the code, for the player who holds the mouse over it. */
export interface NameDescription {
  /** What the name is, and its type, such as "(local variable) DateTime? closedOn". */
  readonly signature: string;
  /** What the code or a library says about it, as plain text. Empty if nobody wrote anything. */
  readonly documentation: string;
  /** Where the name starts and ends in its line. Columns start at 1. */
  readonly column: number;
  readonly endColumn: number;
}

/** TypeScript and React, for the bank's .ts and .tsx files. Provided by React preview. */
export interface ReactCompiler {
  /** Type checks the .ts and .tsx files among these files. Empty when all is well. */
  check(files: SourceFiles): Promise<readonly Diagnostic[]>;
  /** What the name at a place in one of these files is, and its type. Null if there is no name. */
  describeName(files: SourceFiles, file: string, line: number, column: number): Promise<NameDescription | null>;
  /** Draws a page in a hidden sandboxed frame. Mission checks read the text. */
  render(files: SourceFiles, view: string, data: PageData): Promise<RenderedPage>;
}

export interface Services {
  readonly csharp: CSharpCompiler;
  readonly database: BankDatabase;
  readonly repository: Repository;
  readonly disk: Disk;
  readonly react: ReactCompiler;
}
