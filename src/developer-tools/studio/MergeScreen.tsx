// The screen for conflicts: what the player wrote next to what a coworker wrote, and four ways to decide.
// Every decision goes straight into the file, so the player can switch between this screen and the editor at any time.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  changedParts, type Conflict, currentDecisions, decide, type Decision, findConflicts, hasMarks, linesBefore, textOf,
} from "../git/conflicts.ts";
import type { CommitInfo } from "../git/objects.ts";
import { fileName } from "../paths.ts";
import type { Sides } from "../repository.ts";
import { useTools } from "../tools.ts";
import type { MergeProgress } from "./merge-progress.ts";
import styles from "./MergeScreen.module.css";

const CONTEXT_LINES = 2;

const linesOf = (text: string) => text.split("\n").slice(0, text.endsWith("\n") ? -1 : undefined);
const count = (number: number, noun: string) => `${number} ${noun}${number === 1 ? "" : "s"}`;

/** Removes the spaces that every line starts with, so that long lines have more room. */
function withoutIndent(text: string, ...others: readonly string[]): string {
  const indents = [text, ...others].flatMap(linesOf).filter((line) => line.trim()).map((line) => line.search(/\S/));
  return indents.length > 0 ? text.replace(new RegExp(`^ {1,${Math.min(...indents)}}`, "gm"), "") : text;
}

/** "Sam", or "Sam and Gwen". */
function firstNames(commits: readonly CommitInfo[]): string {
  return [...new Set(commits.map(({ author }) => author.name.split(" ")[0]))].join(" and ") || "a coworker";
}

function useSides(path: string): Sides | null {
  const [, { repository }] = useTools();
  const [sides, setSides] = useState<Sides | null>(null);
  useEffect(() => {
    let outdated = false;
    repository.sidesOf(path).then(
      (found) => { if (!outdated) { setSides(found); } },
      (error: unknown) => console.error("The two versions could not be read.", error),
    );
    return () => { outdated = true; };
  }, [repository, path]);
  return sides;
}

function describe({ ours, theirs }: Conflict, before: string, name: string): string {
  if (!before) {
    return `You and ${name} both added something here.`;
  }
  const lines = linesOf(before).length === 1 ? "this line" : "these lines";
  if (!ours || !theirs) {
    return ours ? `You changed ${lines}, and ${name} deleted ${lines === "this line" ? "it" : "them"}.` : `You deleted ${lines}, and ${name} changed ${lines === "this line" ? "it" : "them"}.`;
  }
  return `You and ${name} both changed ${lines}.`;
}

/** One version. Words that are new since the version before are marked, unless everything is new. */
function Code({ text, before }: { readonly text: string; readonly before: string }) {
  if (!text) {
    return <p className={styles.nothing}>Nothing. The lines are gone in this version.</p>;
  }
  return (
    <pre>
      {before ? changedParts(before, text).map((part, index) => part.changed && part.text.trim() ? <mark key={index}>{part.text}</mark> : part.text) : text}
    </pre>
  );
}

const DECIDED: Readonly<Record<Decision["kind"], (name: string) => string>> = {
  ours: () => "Decided: yours",
  theirs: (name) => `Decided: ${name}'s`,
  both: () => "Decided: both",
  own: () => "Decided: your own version",
};

function ConflictCard({ number, of, line, conflict, before, above, below, decision, name, sides, onDecide }: {
  readonly number: number;
  readonly of: number;
  readonly line: number;
  readonly conflict: Conflict;
  readonly before: string;
  readonly above: string;
  readonly below: string;
  readonly decision: Decision | null;
  readonly name: string;
  readonly sides: Sides;
  readonly onDecide: (decision: Decision) => void;
}) {
  const own = useRef<HTMLTextAreaElement>(null);
  const [writes, setWrites] = useState(false);
  useEffect(() => {
    if (writes) {
      own.current?.focus();
    }
  }, [writes]);
  const keep = (kind: "ours" | "theirs" | "both") => () => {
    setWrites(false);
    onDecide({ kind, text: textOf(kind, conflict) });
  };
  const button = (kind: Decision["kind"], text: string, onClick: () => void) => (
    <button type="button" aria-pressed={decision?.kind === kind} onClick={onClick}>{text}</button>
  );
  const [ours, theirs, old] = [
    withoutIndent(conflict.ours, conflict.theirs, before), withoutIndent(conflict.theirs, conflict.ours, before), withoutIndent(before, conflict.ours, conflict.theirs),
  ];
  const message = ([latest]: readonly CommitInfo[]) => latest && <q>{latest.message.split("\n")[0]}</q>;
  return (
    <section className={styles.conflict} data-decided={decision !== null} aria-label={`Conflict ${number} of ${of}`}>
      <header>
        <h3>{of > 1 && `${number}. `}{describe(conflict, before, name)}</h3>
        <span className={decision ? styles.decided : styles.open}>{decision ? DECIDED[decision.kind](name) : "Not decided"}</span>
      </header>
      {before && conflict.ours && conflict.theirs && <div className={styles.before}><span>Before</span><pre>{old}</pre></div>}
      <div className={styles.sides}>
        <div className={styles.ours}>
          <h4>Yours {message(sides.ours)}</h4>
          <Code text={ours} before={old} />
          {button("ours", "Keep yours", keep("ours"))}
        </div>
        <div className={styles.theirs}>
          <h4>{name}'s {message(sides.theirs)}</h4>
          <Code text={theirs} before={old} />
          {button("theirs", `Keep ${name}'s`, keep("theirs"))}
        </div>
      </div>
      <div className={styles.more}>
        {button("both", "Keep both", keep("both"))}
        {button("own", "Edit by hand", () => {
          setWrites(true);
          own.current?.focus();
          if (decision?.kind !== "own") {
            onDecide({ kind: "own", text: decision?.text ?? textOf("both", conflict) });
          }
        })}
        <p>
          {before
            ? "Both means two versions of the same code, one below the other. To get both changes into one line, edit by hand."
            : `Both means yours first, and ${name}'s below it.`}
        </p>
      </div>
      <div className={styles.result}>
        <h4>In the file, from line {line}</h4>
        <pre className={styles.around}>{above}</pre>
        {decision === null
          ? <p className={styles.nothing}>Git's marks are here until you decide. The code does not compile with them.</p>
          : decision.kind === "own"
            ? (
              <textarea
                ref={own}
                aria-label={`Your own version of conflict ${number}`}
                spellCheck={false}
                rows={Math.max(2, linesOf(decision.text).length)}
                value={decision.text.replace(/\n$/, "")}
                onChange={({ target: { value } }) => onDecide({ kind: "own", text: value ? `${value}\n` : "" })}
              />
            )
            : decision.text ? <pre className={styles.chosen}>{decision.text}</pre> : <p className={styles.nothing}>Nothing. The lines are gone.</p>}
        <pre className={styles.around}>{below}</pre>
      </div>
    </section>
  );
}

export function MergeScreen({ path, progress, testing, onOpenEditor, onOpenConflicts, onTest, onCommit }: {
  readonly path: string;
  readonly progress: MergeProgress;
  readonly testing: boolean;
  readonly onOpenEditor: (path: string) => void;
  readonly onOpenConflicts: (path: string) => void;
  readonly onTest: () => void;
  readonly onCommit: () => void;
}) {
  const [{ files, merge }, tools] = useTools();
  const text = files[path] ?? "";
  const saved = merge?.decisions[path];
  const sides = useSides(path);
  const cards = useRef<HTMLDivElement>(null);
  const [startingOver, setStartingOver] = useState(false);
  const decisions = useMemo(() => currentDecisions(text, saved), [text, saved]);
  const pieces = useMemo(() => findConflicts(decisions.marked), [decisions.marked]);
  const before = useMemo(() => sides ? linesBefore(pieces, sides.base) : [], [pieces, sides]);
  if (!sides) {
    return <div className={styles.screen} />;
  }

  const name = firstNames(sides.theirs);
  const total = decisions.made.length;
  const decided = decisions.made.filter((decision) => decision !== null).length;
  const strayMark = pieces.some((piece) => typeof piece === "string" && hasMarks(piece));
  const nextFile = progress.files.find((file) => file.path !== path && !file.finished);
  const goToNextConflict = () => {
    const next = cards.current?.querySelector("[data-decided=false]");
    next?.scrollIntoView({ block: "start", behavior: "smooth" });
    next?.querySelector("button")?.focus({ preventScroll: true });
  };

  const [advice, action] = ((): [string, { text: string; run: () => void }?] => {
    if (strayMark) {
      return ["One of Git's marks is left over, without the rest of its conflict. Delete that line in the editor.", { text: "Open the editor", run: () => onOpenEditor(path) }];
    }
    if (decided < total) {
      return [`${decided} of ${total} decided.`, { text: decided === 0 ? "Go to the first one" : "Go to the next one", run: goToNextConflict }];
    }
    if (nextFile) {
      return [`This file is finished. ${fileName(nextFile.path)} is next.`, { text: `Go to ${fileName(nextFile.path)}`, run: () => onOpenConflicts(nextFile.path) }];
    }
    if (progress.step === "commit") {
      return ["It compiles, and the tests pass. Commit it, and then push.", { text: "Go to the commit", run: onCommit }];
    }
    return progress.failed
      ? ["Something is still wrong. The panel below says what. Fix it in the editor, and test again.", { text: "Open the editor", run: () => onOpenEditor(path) }]
      : ["Every conflict is decided. Now see whether the two halves get along.", { text: testing ? "Testing…" : "Test the result", run: onTest }];
  })();

  let line = 1;
  let next = 0;
  return (
    <div className={styles.screen}>
      <div className={styles.cards} ref={cards}>
        <header className={styles.intro}>
          <h2>{total === 0 ? `No conflicts left in ${fileName(path)}` : `You and ${name} changed the same part of ${fileName(path)}`}</h2>
          <p>
            {total === 0
              ? "Every line is decided, and Git's marks are gone."
              : `Git merged the rest of the file by itself. In ${count(total, "place")} it would have to guess, and Git does not guess. Pick what stays.`}
          </p>
          <div className={styles.tools}>
            <button type="button" onClick={() => onOpenEditor(path)}>Show the whole file</button>
            {startingOver
              ? <button type="button" className={styles.danger} autoFocus onBlur={() => setStartingOver(false)} onClick={() => { setStartingOver(false); void tools.repository.startOver(path); }}>Really? Your decisions in this file are lost</button>
              : (decided > 0 || total === 0) && <button type="button" onClick={() => setStartingOver(true)}>Start this file over</button>}
          </div>
        </header>
        {pieces.map((piece, index) => {
          if (typeof piece === "string") {
            line += linesOf(piece).length;
            return null;
          }
          const number = next++;
          const decision = decisions.made[number] ?? null;
          const startsAt = line;
          line += linesOf(decision?.text ?? piece.marked).length;
          return (
            <ConflictCard
              key={`${decisions.marked.length}-${number}`}
              number={number + 1}
              of={total}
              line={startsAt}
              conflict={piece}
              before={before[number] ?? ""}
              above={linesOf(pieces[index - 1] as string).slice(-CONTEXT_LINES).join("\n")}
              below={linesOf(pieces[index + 1] as string).slice(0, CONTEXT_LINES).join("\n")}
              decision={decision}
              name={name}
              sides={sides}
              onDecide={(made) => tools.decide(path, decide(decisions, number, made))}
            />
          );
        })}
      </div>
      <footer className={styles.next} data-finished={decided === total && !strayMark && !progress.failed}>
        <p role="status">{advice}</p>
        {action && <button type="button" disabled={testing} onClick={action.run}>{action.text}</button>}
      </footer>
    </div>
  );
}

/** Above the editor, while the file has Git's marks: how to read them, and the way to the screen. */
export function MarksNote({ path, onOpenConflicts }: { readonly path: string; readonly onOpenConflicts: (path: string) => void }) {
  const [{ files }] = useTools();
  const sides = useSides(path);
  const text = files[path] ?? "";
  const left = findConflicts(text).filter((piece) => typeof piece !== "string").length;
  if (!sides) {
    return null;
  }
  return (
    <div className={styles.note}>
      <p>
        {!hasMarks(text) ? "No conflicts left in this file."
          : left === 0 ? "One of Git's marks is left over. Delete that line."
            : `${count(left, "conflict")} left. Above ======= is what you wrote, and below it is what ${firstNames(sides.theirs)} wrote.`}
      </p>
      <button type="button" onClick={() => onOpenConflicts(path)}>Show the versions side by side</button>
    </div>
  );
}
