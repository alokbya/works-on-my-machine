// The computer's tools, and the services that one folder provides and others use.
// Everything here runs in the player's own browser (firm rule 1).

import type { PersonId } from "./people.ts";

export const TOOL_IDS = [
  "studio", // Lanternworks Studio
  "rowkeeper",
  "build-mule",
  "browser", // Lookabout, Heap Underflow, the rest of the invented web, and the bank's test site
  "chat", // Deskside
  "mail",
  "tickets",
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
  readonly diagnostics: readonly Diagnostic[];
  /** Empty unless the code compiled and its tests ran to the end. */
  readonly tests: readonly TestResult[];
  /** Why the build was stopped. */
  readonly reason: string | null;
  readonly milliseconds: number;
}

/** The data of one page of the bank's app. Each field becomes a prop of the component that draws the page. */
export type PageData = { readonly [prop: string]: Json };

/** What the bank's app answers when someone opens one of its pages. */
export type SiteResponse =
  /**
   * `view` is the TSX file that draws the page, such as "CustomerList.tsx". Its default export is a React component.
   * docs/mission-format.md says what that file may import.
   */
  | { readonly kind: "page"; readonly view: string; readonly data: PageData }
  | { readonly kind: "not found" }
  | { readonly kind: "crashed"; readonly crash: Crash }
  | { readonly kind: "did not compile"; readonly diagnostics: readonly Diagnostic[] }
  | { readonly kind: "stopped"; readonly reason: string };

export interface Completion {
  readonly name: string;
  readonly kind: "type" | "method" | "property" | "variable" | "keyword";
  /** The declaration, such as "DateTime DateTime.AddDays(double value)". */
  readonly signature: string;
}

/**
 * The C# compiler in its background worker. Provided by Developer tools. docs/compiler.md explains the choice.
 * Every call takes all files and its own copy of the database, so no call depends on an earlier one.
 */
export interface CSharpCompiler {
  /** Starts the download (DAY-2). Resolves when the compiler is ready. Calling it again changes nothing. */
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

/** The bank's SQLite database, which the page owns. Provided by Developer tools. */
export interface BankDatabase {
  /** Replaces the whole database with the result of this SQL. */
  reset(seedSql: string): Promise<void>;
  /** Runs one SQL statement. Throws an Error with SQLite's own message (PC-2). */
  query(sql: string, values?: readonly SqlValue[]): Promise<QueryResult>;
  /** The whole database as bytes, for the C# compiler. */
  copy(): Promise<Uint8Array>;
}

/**
 * The bank's Git repository. Provided by Developer tools. Only what other folders need is here: committing, pushing,
 * pulling and conflicts belong to Lanternworks Studio and stay inside that folder.
 */
export interface Repository {
  /** Replaces the repository with one commit that holds these files. */
  reset(files: SourceFiles): Promise<CommitId>;
  /** The files as the player has them now, saved or not committed. */
  workingFiles(): Promise<SourceFiles>;
  filesAt(commit: CommitId): Promise<SourceFiles>;
  /** A coworker pushes a change. The player gets it with the next pull. Files that are not listed stay the same. */
  pushAsCoworker(author: PersonId, message: string, files: SourceFiles): Promise<CommitId>;
}

export interface RenderedPage {
  /** All text that the page shows. Empty when it crashed. */
  readonly text: string;
  /** What the player's React code threw, or that it ran for too long. */
  readonly error: string | null;
}

/** TypeScript and React, for the bank's .ts and .tsx files. Provided by React preview. */
export interface ReactCompiler {
  /** Type checks the .ts and .tsx files among these files. Empty when all is well. */
  check(files: SourceFiles): Promise<readonly Diagnostic[]>;
  /** Draws a page in a hidden sandboxed frame. Mission checks read the text. */
  render(files: SourceFiles, view: string, data: PageData): Promise<RenderedPage>;
}

export interface Services {
  readonly csharp: CSharpCompiler;
  readonly database: BankDatabase;
  readonly repository: Repository;
  readonly react: ReactCompiler;
}
