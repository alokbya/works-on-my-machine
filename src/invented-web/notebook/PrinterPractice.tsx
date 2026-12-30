import { useState } from "react";
import { useGame, useGameState } from "../../shared/hooks.ts";
import type { Job } from "../../shared/desk.ts";
import { trays } from "../../shared/printer.ts";
import css from "./PrinterPractice.module.css";

function output(jobs: readonly Job[]) {
  return jobs.map((job) => "#" + job.id).join("  ·  ") || "Empty";
}

export default function PrinterPractice({ close }: { close: () => void }) {
  const { jobs, example } = useGameState((s) => s.desk);
  const game = useGame();
  const [file, setFile] = useState("notes.txt");
  const [revised, revise] = useState(false);
  const { sam, expected, mismatch } = trays(jobs);
  const originals = jobs.filter((job, i) => jobs.findIndex((other) => other.id === job.id) === i);
  const next = originals.length + 17;
  const run = (items: readonly Job[]) => game.send({ type: "desk/acted", action: { type: "practice", jobs: items } });
  const wrong = mismatch >= 0;
  const missed = wrong && jobs[mismatch - 1]?.file === jobs[mismatch]?.file;
  return (
    <section role="dialog" aria-label="Sam’s printer test" className={css.practice}>
      <header>
        Training notes · Something to try with Sam <button onClick={close}>Back to notebook</button>
      </header>
      <div className={css.body}>
        <h2>Is the printer seeing double?</h2>
        <p>
          Sam says, “I just ignore a file if its name matches the one I got last.” Can you find a case where that loses a job or prints an
          extra copy?
        </p>
        <p>
          <strong>Office rule</strong> · Print each job number once. Retries keep their number, even when they arrive late.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (file.trim()) run([...jobs, { id: next, file: file.trim() }]);
          }}
        >
          <label>
            Filename <input value={file} maxLength={36} autoFocus onChange={(e) => setFile(e.target.value)} />
          </label>
          <button type="submit" disabled={!file.trim() || jobs.length >= 30}>
            Send new job #{next}
          </button>
        </form>
        <div>
          {originals.map((job) => (
            <button key={job.id} disabled={jobs.length >= 30} onClick={() => run([...jobs, job])}>
              Retry #{job.id}
            </button>
          ))}
        </div>
        <p className={css.queue}>
          {jobs.map((job, i) => (
            <span key={i} data-wrong={i === mismatch}>
              #{job.id} {job.file}
            </span>
          ))}
          {!jobs.length && "Waiting for the first job."}
        </p>
        <button disabled={!jobs.length} onClick={() => run(jobs.slice(0, -1))}>
          Undo
        </button>
        <button disabled={!jobs.length} onClick={() => run([])}>
          Clear queue
        </button>
        <div aria-live="polite">
          <p>
            Sam’s tray · {output(sam)}
            <br />
            Office rule · {output(expected)}
          </p>
          {wrong && (
            <p>
              First disagreement at input {mismatch + 1}. Job #{jobs[mismatch]?.id} {missed ? "was lost." : "printed again."}{" "}
              {jobs.length === 2 && "Two inputs are enough!"}
            </p>
          )}
          {!wrong && jobs.length > 0 && <p>The trays agree so far.</p>}
        </div>
        {wrong && (
          <button
            onClick={() => {
              game.send({ type: "desk/acted", action: { type: "example" } });
              revise(true);
            }}
          >
            Show Sam and keep this test
          </button>
        )}
        {example && (
          <>
            <p>Sam says, “What if I remember every number I’ve already printed?”</p>
            <button onClick={() => revise(!revised)}>{revised ? "Hide revised tray" : "Run Sam’s revision"}</button>
            <button onClick={() => run(example)}>Replay saved test</button>
            {revised && <p>Revised tray · {output(trays(jobs).revised)}</p>}
          </>
        )}
      </div>
    </section>
  );
}
