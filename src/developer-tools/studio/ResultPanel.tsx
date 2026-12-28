// Below the editor: what the last build said, the mistakes in the code right now, and the last test run.

import type { ReactNode } from "react";
import { describeCrash, describeDiagnostic } from "../../shared/build-text.ts";
import type { Diagnostic, TestResult } from "../../shared/computer.ts";
import { formatTime } from "../../shared/time.ts";
import { countProblems, countTests, describeProject, printedBy } from "../builds.ts";
import { fileName } from "../paths.ts";
import type { StudioResult, StudioState } from "../state.ts";
import { useTools } from "../tools.ts";
import { type FoundList, titleOf } from "./code-search.ts";
import type { Place } from "./Studio.tsx";
import styles from "./Studio.module.css";

type GoTo = (place: Place) => void;

function Output({ result }: { readonly result: StudioResult | null }) {
  if (!result) {
    return <p className={styles.quiet}>Nothing was built yet. Build compiles the code. Run tests compiles it and then runs every test.</p>;
  }
  const { kind, at, build: { outcome, projects = [], diagnostics, tests, reason, milliseconds } } = result;
  const lines = [
    `${kind === "build" ? "Build" : "Build and test"} started at ${formatTime(at)}`,
    ...projects.map(describeProject),
    ...diagnostics.map(describeDiagnostic),
    ...outcome === "stopped" ? [] : [`Compiled with ${countProblems(diagnostics)}.`],
    ...tests.flatMap((test) => {
      const printed = printedBy(test);
      return printed === null ? [] : [`${test.name} printed: ${printed}`];
    }),
    ...reason ? [reason] : [],
    ...tests.length > 0 ? [`Tests: ${countTests({ tests })}.`] : [],
    `Finished in ${(milliseconds / 1000).toFixed(2)} seconds: ${outcome}.`,
  ];
  return <pre>{lines.join("\n")}</pre>;
}

function Problems({ problems, checked, onGoTo }: { readonly problems: readonly Diagnostic[]; readonly checked: boolean; readonly onGoTo: GoTo }) {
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
          <button type="button" onClick={() => onGoTo(problem)}>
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

function Test({ test, onGoTo }: { readonly test: TestResult; readonly onGoTo: GoTo }) {
  const printed = printedBy(test);
  return (
    <li>
      <span className={test.crash ? styles.error : styles.passed}>{test.crash ? "FAILED" : "passed"}</span> {test.name}
      {printed !== null && <> <small>printed:</small><pre className={styles.printed}>{printed}</pre></>}
      {test.crash && <pre>{withLinks(describeCrash(test.crash), onGoTo)}</pre>}
    </li>
  );
}

function Tests({ result, outdated, onGoTo }: { readonly result: StudioResult | null; readonly outdated: boolean; readonly onGoTo: GoTo }) {
  if (result?.kind !== "tests" || result.build.tests.length === 0) {
    return <p className={styles.quiet}>No test results. Tests only run when the code compiles.</p>;
  }
  // What failed comes first, so that a small window shows where the mistake is.
  const tests = result.build.tests.toSorted((one, other) => Number(other.crash !== null) - Number(one.crash !== null));
  return (
    <>
      <p className={styles.summary}>{countTests(result.build)}, at {formatTime(result.at)}{outdated && ", before your last change"}</p>
      <ul className={styles.tests}>{tests.map((test) => <Test key={test.name} test={test} onGoTo={onGoTo} />)}</ul>
    </>
  );
}

function FoundPlaces({ found, code, onGoTo }: { readonly found: FoundList | undefined; readonly code: string | null; readonly onGoTo: GoTo }) {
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
              <button type="button" title={file} onClick={() => onGoTo(place)}>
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

export function ResultPanel({ problems, checked, code, onGoTo }: {
  readonly problems: readonly Diagnostic[];
  readonly checked: boolean;
  /** `fingerprint` of the code as it is now, to see which results are older. Null if there are no results. */
  readonly code: string | null;
  readonly onGoTo: GoTo;
}) {
  const [{ studio: { panel, result, found } }, tools] = useTools();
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
        {panel === "tests" && <Tests result={result} outdated={result?.code !== code} onGoTo={onGoTo} />}
        {panel === "found" && <FoundPlaces found={found} code={code} onGoTo={onGoTo} />}
      </div>
    </section>
  );
}
