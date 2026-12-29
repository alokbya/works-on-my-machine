// Hitching Post: the bank's website for pull requests (PC-11). The Browser window shows it at REQUESTS_SITE.
//
//   /                       all pull requests, also those of the coworkers
//   /pulls/3                one pull request: its ticket, the checks, the merge button, what Marcus says, and the change
//   /nightly-job/pulls/118  one that a coworker wrote for another program, and the player may review (PC-14)
//
// A push opens a pull request by itself (pull-requests.ts). The hitch command of Rash does the same as these pages.

import { useState } from "react";
import { useGame, useGameState } from "../../shared/hooks.ts";
import type { RequestsProps } from "../../shared/parts.ts";
import { PEOPLE } from "../../shared/people.ts";
import { TEST_SITE } from "../../shared/state.ts";
import { commitOf, MASTER } from "../branches.ts";
import { type Check as RequestCheck, isBuilding, placeOf, type PullRequest, REPOSITORY, type RequestComment } from "../pull-requests.ts";
import { describeSeconds } from "../story-date.ts";
import { type Tools, useTools } from "../tools.ts";
import { Changes } from "./Changes.tsx";
import { CoworkerRequestPage, CoworkersList } from "./CoworkerRequest.tsx";
import styles from "./PullRequests.module.css";
import { useLoaded } from "./use-loaded.ts";
import { useRequest } from "./use-request.ts";

type Go = RequestsProps["onNavigate"];

const LOOKS: Readonly<Record<PullRequest["status"], string>> = { open: "Open", merged: "Merged", closed: "Closed" };

function List({ go }: { readonly go: Go }) {
  const [state] = useTools();
  const requests = [...state.requests ?? []].reverse();
  return (
    <>
      <h1>Pull requests</h1>
      {requests.length === 0 && <p className={styles.quiet}>There are none yet. A push to a branch opens one.</p>}
      <ul className={styles.list}>
        {requests.map((request) => (
          <li key={request.number}>
            <span className={styles[request.status]}>{LOOKS[request.status]}</span>
            <button type="button" onClick={() => go(`/pulls/${request.number}`)}>#{request.number} {request.title}</button>
            <small>{request.branch}, {request.author}, {describeSeconds(request.merged?.at ?? request.openedAt)}</small>
          </li>
        ))}
      </ul>
      <CoworkersList go={go} />
    </>
  );
}

function Comment({ comment, author, onReply }: { readonly comment: RequestComment; readonly author: string; onReply(text: string): void }) {
  const name = comment.from === "player" ? author : PEOPLE[comment.from].name;
  const place = placeOf(comment);
  return (
    <li className={styles.comment}>
      <header><b>{name}</b> {comment.approves && <span className={styles.merged}>Approved</span>}{comment.asksForChange && <span className={styles.open}>Asks for a change</span>} <small>{describeSeconds(comment.at)}</small></header>
      {place && <p className={styles.quiet}>{place}</p>}
      <p>{comment.text}</p>
      {comment.replies && <div className={styles.replies}>{comment.replies.map((text) => <button key={text} type="button" onClick={() => onReply(text)}>{text}</button>)}</div>}
    </li>
  );
}

/** "ok", "no" or "wait", with a sentence. */
function Check({ is, children }: { readonly is: RequestCheck["is"]; readonly children: React.ReactNode }) {
  return <li className={styles[is]}><span role="img" aria-label={{ ok: "Done", no: "Not possible", wait: "Waiting" }[is]}>{{ ok: "✓", no: "✕", wait: "…" }[is]}</span> <span>{children}</span></li>;
}

function BeforeTheMerge({ request, tools }: { readonly request: PullRequest; readonly tools: Tools }) {
  const { checks, missing, problem, merging, merge } = useRequest(request);
  return (
    <section className={styles.checks} aria-label="Before the merge">
      <ul>{checks.map(({ is, text }, index) => <Check key={index} is={is}>{text}</Check>)}</ul>
      <div>
        <button type="button" className={styles.main} disabled={missing !== null || merging} onClick={() => void merge()}>Merge into {MASTER}</button>
        <button type="button" onClick={() => tools.requests.close(request.number)}>Close without merging</button>
      </div>
      <p role="status" className={problem ? styles.problem : styles.quiet}>{problem ?? missing ?? `Everything is ready. After the merge, Build Mule puts ${MASTER} on the test site.`}</p>
    </section>
  );
}

function AfterTheMerge({ request, tools }: { readonly request: PullRequest; readonly tools: Tools }) {
  const game = useGame();
  const [state] = useTools();
  const deployed = useGameState(({ computer }) => computer.deployed);
  const build = state.builds.findLast(({ commit }) => commit === request.merged!.commit);
  const { missions } = useGameState((now) => now);
  const { ticket } = request;
  const number = ticket && game.missions[ticket]?.ticket.number;
  const hasBranch = commitOf(state, "server", request.branch) === request.head;
  return (
    <section className={styles.checks} aria-label="After the merge">
      <ul>
        <Check is="ok">{request.branch} is in {MASTER} since {describeSeconds(request.merged!.at)}.</Check>
        <Check is={!build || isBuilding(build) ? "wait" : build.status === "passed" ? "ok" : "no"}>
          {!build || isBuilding(build) ? `Build Mule is testing ${MASTER}, and puts it on the test site after that.`
            : build.status !== "passed" ? `Build #${build.number} of ${MASTER} failed, so the test site did not change.`
              : deployed === build.commit ? `Build #${build.number} is on the test site.` : `Build #${build.number} passed. The test site has a newer one by now.`}
        </Check>
        {ticket && number && (missions[ticket].status === "closed" ? <Check is="ok">{number} is closed.</Check>
          : !build || isBuilding(build) || missions[ticket].solved ? <Check is="wait">{number} {missions[ticket].closedEarly ? "stays closed" : "closes by itself"}, if this solves it.</Check>
            : <Check is="no">{number} is still open. {missions[ticket].untested ? "The test site is right, but the test that the ticket asks for is missing." : "The test site still has the problem."}</Check>)}
      </ul>
      <div>
        {build?.status === "passed" && <button type="button" className={styles.main} onClick={() => game.send({ type: "browser/navigated", address: `${TEST_SITE}/customers` })}>Open the test site</button>}
        {hasBranch && <button type="button" onClick={() => void tools.git(() => tools.repository.deleteOnServer(request.branch))}>Delete {request.branch} on the server</button>}
      </div>
    </section>
  );
}

/** The ticket that it closes, and who may approve it. */
function Facts({ request: { ticket: id, reviewers = [] } }: { readonly request: PullRequest }) {
  const game = useGame();
  const ticket = id && game.missions[id]?.ticket;
  return (
    <dl className={styles.facts}>
      {ticket && <div><dt>Ticket</dt><dd><button type="button" onClick={() => game.send({ type: "computer/tool-opened", tool: "tickets" })}>{ticket.number}</button> {ticket.subject}</dd></div>}
      {reviewers.length > 0 && <div><dt>Reviewers</dt><dd>{reviewers.map((person) => PEOPLE[person].name).join(", ")}</dd></div>}
    </dl>
  );
}

function Request({ number }: { readonly number: number }) {
  const [state, tools] = useTools();
  const request = state.requests?.find((other) => other.number === number);
  const { server } = state.branches;
  const change = useLoaded(request ? `${request.head} ${request.merged?.commit ?? server}` : "", async () => request ? tools.requests.compare(request) : null);
  const [problem, setProblem] = useState<string | null>(null);
  if (!request) {
    return <><h1>There is no pull request #{number}</h1><p>The list has all of them.</p></>;
  }
  return (
    <>
      <h1>{request.title} <small>#{request.number}</small></h1>
      <p className={styles.way}><span className={styles[request.status]}>{LOOKS[request.status]}</span> <b>{request.branch}</b> → <b>{MASTER}</b>, opened by {request.author}, {describeSeconds(request.openedAt)}</p>
      <Facts request={request} />
      {request.text && <p className={styles.text}>{request.text}</p>}
      {request.status === "closed" && commitOf(state, "server", request.branch) !== undefined && (
        <section className={styles.checks} aria-label="Closed">
          <div><button type="button" onClick={() => void tools.requests.open(request.branch).then((answer) => setProblem(typeof answer === "string" ? answer : null))}>Open again</button></div>
          {problem && <p role="status" className={styles.problem}>{problem}</p>}
        </section>
      )}
      {request.status === "open" && <BeforeTheMerge key={request.head} request={request} tools={tools} />}
      {request.status === "merged" && <AfterTheMerge request={request} tools={tools} />}
      {request.comments.length > 0 && (
        <ul className={styles.comments} aria-label="Comments">
          {request.comments.map((comment, index) => <Comment key={index} comment={comment} author={request.author} onReply={(text) => tools.requests.reply(number, text)} />)}
        </ul>
      )}
      <Changes change={change} />
    </>
  );
}

/** The site of a day that began before the bank had pull requests. */
const NotYet = () => (
  <>
    <h1>Not today</h1>
    <p>IT switches pull requests on overnight. Until then, a push to {MASTER} works as it always did, and Build Mule takes over from there.</p>
  </>
);

export function PullRequests({ path, onNavigate }: RequestsProps) {
  const [state] = useTools();
  const [, program, number] = /^(?:\/([a-z-]+))?\/pulls\/(\d+)$/.exec(path) ?? [];
  return (
    <div className={styles.site}>
      <header>
        <button type="button" onClick={() => onNavigate("/")}>Hitching Post</button>
        <span>{program ?? REPOSITORY}</span>
        {state.refs && <small>{MASTER} is protected: a passed build, one approval, and then the merge.</small>}
      </header>
      <main>
        {!state.refs ? <NotYet /> : program ? <CoworkerRequestPage key={path} repository={program} number={Number(number)} />
          : number ? <Request key={number} number={Number(number)} /> : <List go={onNavigate} />}
      </main>
    </div>
  );
}
