// The page of a coworker's pull request (PC-14). The player presses the number of a line and says what is wrong with it,
// or approves. After that, the page shows what the others say, and what changed because of it.

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { type Concern, nameOfRequest, otherReviewers, type Remark } from "../../shared/coworker-requests.ts";
import { useGame, useGameState } from "../../shared/hooks.ts";
import { PEOPLE } from "../../shared/people.ts";
import { MASTER } from "../branches.ts";
import { authorOfRequest, type Entry, entriesOf, numberedConcerns, quote, secondsAt, type ToReview, toReviewIn, whyNot } from "../coworker-requests.ts";
import { placeOf } from "../pull-requests.ts";
import { describeSeconds } from "../story-date.ts";
import { useTools } from "../tools.ts";
import { ChangedFiles, type Marking } from "./ChangedFiles.tsx";
import styles from "./PullRequests.module.css";

const LOOKS = { planned: "Planned", open: "Open", merged: "Merged" };

/** Below the player's own pull requests. Nothing here waits for the player. */
export function CoworkersList({ go }: { go(path: string): void }) {
  const game = useGame();
  const progress = useGameState((state) => state.coworkerRequests);
  const all = toReviewIn({ ...game.getState(), coworkerRequests: progress ?? [] }, game.coworkerRequests);
  return all.length > 0 && (
    <section aria-label="From the others">
      <h2>From the others</h2>
      <ul className={styles.list}>
        {all.map((review) => {
          const { request, progress: { status, review: sent, openedAt = 0 } } = review;
          return (
            <li key={request.id}>
              <span className={styles[status]}>{LOOKS[status]}</span>
              <button type="button" onClick={() => go(`/${request.repository}/pulls/${request.number}`)}>#{request.number} {request.title}</button>
              <small>{request.repository}, {authorOfRequest(request)}, {describeSeconds(secondsAt(openedAt))}{sent ? ", reviewed by you" : whyNot(review) ? "" : ", you're a reviewer"}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The short list of concerns, below the line that the player has marked. */
function Concerns({ line, onChoose, onCancel }: { readonly line: number; onChoose(concern: Concern): void; onCancel(): void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.querySelector("button")?.focus({ preventScroll: true }), []);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onCancel();
    }
  };
  return (
    <div ref={box} className={styles.concerns} role="group" aria-label={`What worries you about line ${line}?`} onKeyDown={onKeyDown}>
      <p>What worries you about line {line}?</p>
      {numberedConcerns.map(({ concern, text }) => <button key={concern} type="button" onClick={() => onChoose(concern)}>{text}</button>)}
      <button type="button" className={styles.cancel} onClick={onCancel}>Nothing, never mind</button>
    </div>
  );
}

function Said({ entry, review: { request } }: { readonly entry: Entry; readonly review: ToReview }) {
  const name = useGameState((state) => state.player.name);
  const at = <small>{describeSeconds(secondsAt(entry.at))}</small>;
  if (entry.kind !== "comment") {
    const author = PEOPLE[request.author].name;
    return <li className={styles.happened}>{entry.kind === "merged" ? <><b>{author}</b> merged it into {MASTER}</> : <><b>{author}</b> pushed a correction: “{request.mistake?.correction}”</>} {at}</li>;
  }
  const { from, approves, file, line, text } = entry;
  return (
    <li className={styles.comment}>
      <header><b>{from === "player" ? name : PEOPLE[from].name}</b> {approves && <span className={styles.merged}>Approved</span>} {at}</header>
      {file && line && <p className={styles.quiet}>{placeOf(entry)}: <code>{quote(request, file, line)}</code></p>}
      <p>{text}</p>
    </li>
  );
}

const countRemarks = (count: number) => `${count} remark${count === 1 ? "" : "s"}`;

function YourReview({ review, draft, onTakeBack, onSend }: { readonly review: ToReview; readonly draft: readonly Remark[]; onTakeBack(remark: Remark): void; onSend(approves: boolean): void }) {
  const closed = whyNot(review);
  return (
    <section className={styles.checks} aria-label="Your review">
      {closed ? <p className={styles.quiet}>{closed}</p> : (
        <>
          <p>Does something worry you? Press the number of its line below. If nothing does, approve it. One approval is enough, so you can also leave it to the others.</p>
          {draft.length > 0 && (
            <ul>
              {draft.map((remark) => (
                <li key={`${remark.file} ${remark.line} ${remark.concern}`}>
                  <span aria-hidden="true">•</span>
                  <span>{placeOf(remark)}: {numberedConcerns.find(({ concern }) => concern === remark.concern)!.text}</span>
                  <button type="button" onClick={() => onTakeBack(remark)}>Take back</button>
                </li>
              ))}
            </ul>
          )}
          <div>
            <button type="button" className={styles.main} disabled={draft.length === 0} onClick={() => onSend(false)}>{draft.length === 0 ? "Send remarks" : `Send ${countRemarks(draft.length)}`}</button>
            <button type="button" onClick={() => onSend(true)}>{draft.length === 0 ? "Approve" : `Approve, with ${countRemarks(draft.length)}`}</button>
          </div>
          {draft.length > 0 && <p className={styles.quiet}>Nobody sees your remarks until you send them, and you review a pull request once.</p>}
        </>
      )}
    </section>
  );
}

export function CoworkerRequestPage({ repository, number }: { readonly repository: string; readonly number: number }) {
  const [state, { reviews }] = useTools();
  const player = useGameState((now) => now.player.name);
  // Drawn again when something happens to it, and not on every tick of the clock.
  useGameState((now) => now.coworkerRequests);
  const review = reviews.find(number, repository);
  const [marked, setMarked] = useState<{ readonly file: string; readonly line: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [version, setVersion] = useState<"first" | "corrected" | null>(null);
  if (!review) {
    return <><h1>There is no pull request {repository} #{number}</h1><p>The list has all of them.</p></>;
  }
  const { request, progress: { status, openedAt = 0, correctedAt } } = review;
  const draft = state.reviewDrafts?.[request.id] ?? [];
  const isOpen = whyNot(review) === null;
  const corrected = correctedAt !== undefined && version !== "first" ? request.mistake?.corrected : undefined;
  const entries = entriesOf(review);
  const marking: Marking = {
    onLine: isOpen ? (file, line) => { setProblem(null); setMarked(marked?.file === file && marked.line === line ? null : { file, line }); } : undefined,
    below(file, line) {
      const remarks = isOpen ? draft.filter((remark) => remark.file === file && remark.line === line) : [];
      const asks = isOpen && marked?.file === file && marked.line === line;
      return (remarks.length > 0 || asks) && (
        <>
          {remarks.map((remark) => <p key={remark.concern} className={styles.remark}><b>You:</b> {numberedConcerns.find(({ concern }) => concern === remark.concern)!.text}</p>)}
          {asks && <Concerns line={line} onCancel={() => setMarked(null)} onChoose={(concern) => { setProblem(reviews.mark(review, { file, line, concern })); setMarked(null); }} />}
        </>
      );
    },
  };
  return (
    <>
      <h1>{request.title} <small>#{number}</small></h1>
      <p className={styles.way}><span className={styles[status]}>{LOOKS[status]}</span> <b>{request.branch}</b> → <b>{MASTER}</b>, opened by {authorOfRequest(request)}, {describeSeconds(secondsAt(openedAt))}</p>
      <dl className={styles.facts}>
        <div><dt>Program</dt><dd>{repository}</dd></div>
        <div><dt>Reviewers</dt><dd>{[...otherReviewers(request.author).map((id) => PEOPLE[id].name), `${player} (you)`].join(", ")}</dd></div>
        <div><dt>Build Mule</dt><dd>It compiles, and its tests pass</dd></div>
      </dl>
      <p className={styles.text}>{request.text}</p>
      <YourReview
        review={review}
        draft={draft}
        onTakeBack={(remark) => { reviews.takeBack(review, remark); setProblem(null); }}
        onSend={(approves) => { setMarked(null); setProblem(reviews.send(review, approves)); }}
      />
      <p role="status" className={styles.problem}>{problem}</p>
      {entries.length > 0 && <ul className={styles.comments} aria-label="Comments">{entries.map((entry, index) => <Said key={index} entry={entry} review={review} />)}</ul>}
      {correctedAt !== undefined && (
        <div className={styles.versions} role="group" aria-label="Which version">
          <button type="button" aria-pressed={corrected !== undefined} onClick={() => setVersion("corrected")}>The correction</button>
          <button type="button" aria-pressed={corrected === undefined} onClick={() => setVersion("first")}>The first version</button>
        </div>
      )}
      {corrected ? <ChangedFiles key="corrected" before={request.after} after={corrected} canShowAll />
        : <ChangedFiles key={nameOfRequest(request)} before={request.before} after={request.after} canShowAll marking={marking} />}
    </>
  );
}
