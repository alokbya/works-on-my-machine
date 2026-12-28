// Below the editor: what the last build said, the mistakes in the code right now, and the last test run.

import type { MouseEvent, ReactNode } from "react";
import { describeCrash, describeDiagnostic } from "../../shared/build-text.ts";
import { copyText } from "../../shared/clipboard.ts";
import type { Diagnostic, SourceFiles, TestResult } from "../../shared/computer.ts";
import { useContextMenu } from "../../shared/context-menu.ts";
import { useGame } from "../../shared/hooks.ts";
import { formatTime } from "../../shared/time.ts";
import { searchTheWeb } from "../../shared/web-search.ts";
import { countProblems, countTests, describeProject, printedBy } from "../builds.ts";
import { fileName } from "../paths.ts";
import type { StudioResult, StudioState } from "../state.ts";
import { useTools } from "../tools.ts";
import { type FoundList, titleOf } from "./code-search.ts";
import type { Place } from "./Studio.tsx";
import styles from "./Studio.module.css";
import { placeOfTest } from "./tests-in-code.ts";

type GoTo = (place: Place) => void;

function Output({ result }: { readonly result: StudioResult | null }) {
  const menu = useContextMenu();
  if (!result) {
    return <p className={styles.quiet}>Nothing was built yet. Build compiles the code. Run tests compiles it and then runs every test.</p>;
  }
  const { kind, at, only, build: { outcome, projects = [], diagnostics, tests, skipped, reason, milliseconds } } = result;
  const lines = [
    `${kind === "build" ? "Build" : "Build and test"} started at ${formatTime(at)}${only ? `, only for ${only.join(" and ")}` : ""}`,
    ...projects.map(describeProject),
    ...diagnostics.map(describeDiagnostic),
    ...outcome === "stopped" ? [] : [`Compiled with ${countProblems(diagnostics)}.`],
    ...tests.flatMap((test) => {
      const printed = printedBy(test);
      return printed === null ? [] : [`${test.name} printed: ${printed}`];
    }),
    ...reason ? [reason] : [],
    ...tests.length > 0 ? [`Tests: ${countTests(result.build)}.`] : [],
    `Finished in ${(milliseconds / 1000).toFixed(2)} seconds: ${outcome}${skipped ? ", but only some tests ran" : ""}.`,
  ];
  const text = lines.join("\n");
  return <pre onContextMenu={(event) => menu.open(event, [{ label: "Copy the output", run: () => void copyText(text) }])}>{text}</pre>;
}

function Problems({ problems, checked, onGoTo }: { readonly problems: readonly Diagnostic[]; readonly checked: boolean; readonly onGoTo: GoTo }) {
  const game = useGame();
  const menu = useContextMenu();
  if (!checked) {
    return <p className={styles.quiet}>The compiler is starting. It reads all of the code once, and then it has an opinion.</p>;
  }
  if (problems.length === 0) {
    return <p className={styles.quiet}>The compiler has nothing to complain about. That says nothing about whether the code is right.</p>;
  }
  return (
    <ul className={styles.problems}>
      {problems.map((problem) => (
        <li key={describeDiagnostic(problem)}>
          <button
            type="button"
            onClick={() => onGoTo(problem)}
            onContextMenu={(event) => menu.open(event, [
              { label: "Go to this line", run: () => onGoTo(problem) },
              { label: "Copy the message", run: () => void copyText(describeDiagnostic(problem)) },
              { label: `Search the web for ${problem.code}`, run: () => searchTheWeb(game, problem.code) },
            ])}
          >
            <span className={problem.severity === "error" ? styles.error : styles.warning}>{problem.severity}</span>
            <code>{problem.code}</code>
            <span>{problem.message}</span>
            <small title={problem.file}>{fileName(problem.file)}, line {problem.line}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Turns "in src/CustomerLookup.Server/Models/AccountRow.cs:line 23" into something to click, without the folders. */
function withLinks(text: string, onGoTo: GoTo): ReactNode[] {
  return text.split(/(\S+:line \d+)/).map((part, index) => {
    const place = /^(\S+):line (\d+)$/.exec(part);
    return place
      ? <button key={index} type="button" title={place[1]} onClick={() => onGoTo({ file: place[1]!, line: Number(place[2]), column: 1 })}>{fileName(part)}</button>
      : part;
  });
}

/** Runs all tests, or only one or those of one class. Null while something runs already. */
type RunTests = ((only?: string) => void) | null;

interface TestsProps {
  readonly files: SourceFiles;
  readonly onGoTo: GoTo;
  readonly onRun: RunTests;
}

function Test({ test, files, onGoTo, onRun }: { readonly test: TestResult } & TestsProps) {
  const menu = useContextMenu();
  const printed = printedBy(test);
  const className = test.name.split(".")[0]!;
  const onContextMenu = (event: MouseEvent) => {
    const place = placeOfTest(files, test.name);
    const result = `${test.crash ? "FAILED" : "passed"} ${test.name}${printed === null ? "" : `\nprinted: ${printed}`}${test.crash ? `\n${describeCrash(test.crash)}` : ""}`;
    menu.open(event, [
      { label: "Run this test", disabled: !onRun, run: () => onRun?.(test.name) },
      { label: `Run all tests in ${className}`, disabled: !onRun, run: () => onRun?.(className) },
      { label: "Run all tests", disabled: !onRun, run: () => onRun?.() },
      "line",
      { label: "Go to the test", disabled: !place, run: () => place && onGoTo(place) },
      { label: "Copy the result", run: () => void copyText(result) },
    ]);
  };
  return (
    <li onContextMenu={onContextMenu}>
      <span className={test.crash ? styles.error : styles.passed}>{test.crash ? "FAILED" : "passed"}</span> {test.name}
      {printed !== null && <> <small>printed:</small><pre className={styles.printed}>{printed}</pre></>}
      {test.crash && <pre>{withLinks(describeCrash(test.crash), onGoTo)}</pre>}
    </li>
  );
}

/** One test that passes looks a lot like all of them, so this says what did not run. */
function OnlySome({ result: { only = [], build: { tests, skipped } }, onRun }: { readonly result: StudioResult; readonly onRun: RunTests }) {
  return (
    <p className={styles.onlySome}>
      <span>
        Only {tests.length === 1 ? tests[0]!.name : `the ${tests.length} tests in ${only.join(" and ")}`} ran.
        {skipped === 1 ? " One other test did not run, so nobody knows about that one." : ` ${skipped} other tests did not run, so nobody knows about those.`}
      </span>
      <button type="button" disabled={!onRun} onClick={() => onRun?.()}>Run all tests</button>
    </p>
  );
}

function Tests({ result, outdated, ...props }: { readonly result: StudioResult | null; readonly outdated: boolean } & TestsProps) {
  if (result?.only && result.build.tests.length === 0 && result.build.outcome === "tests failed") {
    return <p className={styles.quiet}>No test ran. The code has no test with the name {result.only.join(" or ")}.</p>;
  }
  if (result?.kind !== "tests" || result.build.tests.length === 0) {
    return <p className={styles.quiet}>No test results. Tests only run when the code compiles.</p>;
  }
  // What failed comes first, so that a small window shows where the mistake is.
  const tests = result.build.tests.toSorted((one, other) => Number(other.crash !== null) - Number(one.crash !== null));
  return (
    <>
      <p className={styles.summary}>{countTests(result.build)}, at {formatTime(result.at)}{outdated && ", before your last change"}</p>
      {result.build.skipped && <OnlySome result={result} onRun={props.onRun} />}
      <ul className={styles.tests}>{tests.map((test) => <Test key={test.name} test={test} {...props} />)}</ul>
    </>
  );
}

function FoundPlaces({ found, code, onGoTo }: { readonly found: FoundList | undefined; readonly code: string | null; readonly onGoTo: GoTo }) {
  const menu = useContextMenu();
  if (!found) {
    return <p className={styles.quiet}>Nothing was searched yet. Right-click a name in the C# code, and choose Find All References. Shift+F12 does the same.</p>;
  }
  return (
    <>
      <p className={styles.summary}>
        {titleOf(found)}{found.code !== code && ", before your last change"}{found.count > found.places.length && `. These are the first ${found.places.length}`}
      </p>
      <ul className={styles.found}>
        {found.places.map((place) => {
          const { file, line, column, text: [before, name, after], isDefinition } = place;
          return (
            <li key={`${file}:${line}:${column}`}>
              <button
                type="button"
                title={file}
                onClick={() => onGoTo(place)}
                onContextMenu={(event) => menu.open(event, [
                  { label: "Go to this line", run: () => onGoTo(place) },
                  { label: "Copy the line", run: () => void copyText(before + name + after) },
                ])}
              >
                <small>{fileName(file)}, line {line}</small>
                <code>{before}<mark>{name}</mark>{after}</code>
                {isDefinition && found.what === "references" && <small>definition</small>}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function ResultPanel({ problems, checked, code, onGoTo, onRun }: {
  readonly problems: readonly Diagnostic[];
  readonly checked: boolean;
  /** `fingerprint` of the code as it is now, to see which results are older. Null if there are no results. */
  readonly code: string | null;
  readonly onGoTo: GoTo;
  readonly onRun: RunTests;
}) {
  const [{ files, studio: { panel, result, found } }, tools] = useTools();
  const failed = result?.build.tests.filter(({ crash }) => crash).length ?? 0;
  const tabs: readonly { id: StudioState["panel"]; name: string; count: number }[] = [
    { id: "output", name: "Output", count: 0 },
    { id: "problems", name: "Problems", count: problems.length },
    { id: "tests", name: "Tests", count: failed },
    { id: "found", name: "Find results", count: 0 },
  ];
  return (
    <section className={styles.results} aria-label="Results">
      <div className={styles.resultTabs} role="tablist">
        {tabs.map(({ id, name, count }) => (
          <button key={id} type="button" role="tab" aria-selected={id === panel} onClick={() => tools.updateStudio({ panel: id })}>
            {name}{count > 0 && <span className={styles.badge}>{count}</span>}
          </button>
        ))}
      </div>
      <div className={styles.resultBody} role="tabpanel">
        {panel === "output" && <Output result={result} />}
        {panel === "problems" && <Problems problems={problems} checked={checked} onGoTo={onGoTo} />}
        {panel === "tests" && <Tests result={result} outdated={result?.code !== code} files={files} onGoTo={onGoTo} onRun={onRun} />}
        {panel === "found" && <FoundPlaces found={found} code={code} onGoTo={onGoTo} />}
      </div>
    </section>
  );
}
