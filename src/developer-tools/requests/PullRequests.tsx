// Hitching Post: the bank's website for pull requests (PC-11). The Browser window shows it at REQUESTS_SITE.
//
//   /             all pull requests, and the branches that do not have one yet
//   /new/TP-1041  opens a pull request for a branch
//   /pulls/3      one pull request: the checks, the merge button, what Marcus says, and the change

import { type FormEvent, useState } from "react";
import { useGame, useGameState } from "../../shared/hooks.ts";
import type { RequestsProps } from "../../shared/parts.ts";
import { PEOPLE } from "../../shared/people.ts";
import { TEST_SITE } from "../../shared/state.ts";
import { branchesIn, commitOf, MASTER } from "../branches.ts";
import { fileName } from "../paths.ts";
import { buildOf, type PullRequest, type RequestComment, whatIsMissing } from "../pull-requests.ts";
import { describeSeconds } from "../story-date.ts";
import { type Tools, useTools } from "../tools.ts";
import { Changes } from "./Changes.tsx";
import styles from "./PullRequests.module.css";
import { useLoaded } from "./use-loaded.ts";

type Go = RequestsProps["onNavigate"];

const LOOKS: Readonly<Record<PullRequest["status"], string>> = { open: "Open", merged: "Merged", closed: "Closed" };

/** What a branch would bring into master, or has brought there. */
async function compare({ repository, whenReady }: Tools, server: string, head: string, merged?: string) {
  await whenReady();
  const { log, mergeBase, filesAt } = await repository.git();
  // After the merge, the change is what the merge did to master.
  const older = merged ? (await log(merged, 1))[0]!.parents[0]! : server;
  const base = merged ? older : await mergeBase(server, head) ?? server;
  const [commits, before, after] = await Promise.all([repository.commitsSince(older, head), filesAt(base), filesAt(merged ?? head)]);
  return { commits, before, after };
}

function List({ go }: { readonly go: Go }) {
  const [state, tools] = useTools();
  const requests = [...state.requests ?? []].reverse();
  const waiting = branchesIn(state, "server").filter(([name]) => name !== MASTER && !tools.requests.openFor(name));
  const fresh = useLoaded(`${state.branches.server} ${waiting.join(" ")}`, async () => {
    const { contains } = await tools.repository.git();
    const isNew = await Promise.all(waiting.map(async ([, commit]) => !await contains(state.branches.server, commit)));
    return waiting.filter((_, index) => isNew[index]).map(([name]) => name);
  }) ?? [];
  return (
    <>
      {fresh.map((name) => (
        <div key={name} className={styles.hint}>
          <span>The branch <b>{name}</b> has commits that {MASTER} does not have.</span>
          <button type="button" className={styles.main} onClick={() => go(`/new/${name}`)}>New pull request</button>
        </div>
      ))}
      <h1>Pull requests</h1>
      {requests.length === 0 && <p className={styles.quiet}>There are none yet. Push a branch, and this page offers to open one.</p>}
      <ul className={styles.list}>
        {requests.map((request) => (
          <li key={request.number}>
            <span className={styles[request.status]}>{LOOKS[request.status]}</span>
            <button type="button" onClick={() => go(`/pulls/${request.number}`)}>#{request.number} {request.title}</button>
            <small>{request.branch}, {request.author}, {describeSeconds(request.merged?.at ?? request.openedAt)}</small>
          </li>
        ))}
      </ul>
    </>
  );
}

function New({ branch: typed, go }: { readonly branch: string; readonly go: Go }) {
  const [state, tools] = useTools();
  // The address bar makes every letter small.
  const branch = branchesIn(state, "server").find(([name]) => name.toLowerCase() === typed.toLowerCase())?.[0];
  const head = branch && commitOf(state, "server", branch);
  const { server } = state.branches;
  const change = useLoaded(`${server} ${head}`, async () => head ? compare(tools, server, head) : null);
  const [title, setTitle] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const already = branch && tools.requests.openFor(branch);
  if (!branch || branch === MASTER) {
    return <><h1>There is no branch {typed} here</h1><p>Push the branch first. Then come back to this page.</p></>;
  }
  if (already) {
    return (
      <>
        <h1>{branch} has a pull request</h1>
        <p>New pushes to {branch} go into it by themselves.</p>
        <button type="button" className={styles.main} onClick={() => go(`/pulls/${already.number}`)}>Show #{already.number}</button>
      </>
    );
  }
  if (change && change.commits.length === 0) {
    return <><h1>Nothing to merge</h1><p>{MASTER} already has everything that is on {branch}.</p></>;
  }
  // The first commit usually says what the branch is for. A merge from master never does.
  const suggested = change?.commits.findLast(({ parents }) => parents.length < 2)?.message.split("\n")[0] ?? "";
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const answer = await tools.requests.open(branch, title ?? suggested, text);
    if (typeof answer === "string") {
      setProblem(answer);
    } else {
      go(`/pulls/${answer.number}`);
    }
  };
  return (
    <>
      <h1>New pull request</h1>
      <p className={styles.way}><b>{branch}</b> → <b>{MASTER}</b></p>
      <form className={styles.form} onSubmit={submit}>
        <label>Title<input value={title ?? suggested} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>What should Marcus know? <small>You can leave this empty.</small><textarea rows={3} value={text} onChange={(event) => setText(event.target.value)} /></label>
        {problem && <p role="alert" className={styles.problem}>{problem}</p>}
        <button type="submit" className={styles.main} disabled={!change}>Open pull request</button>
      </form>
      <Changes change={change} />
    </>
  );
}

function Comment({ comment, author, onReply }: { readonly comment: RequestComment; readonly author: string; onReply(text: string): void }) {
  const name = comment.from === "player" ? author : PEOPLE[comment.from].name;
  return (
    <li className={styles.comment}>
      <header><b>{name}</b> {comment.approves && <span className={styles.merged}>Approved</span>} <small>{describeSeconds(comment.at)}</small></header>
      <p>{comment.text}</p>
      {comment.replies && <div className={styles.replies}>{comment.replies.map((text) => <button key={text} type="button" onClick={() => onReply(text)}>{text}</button>)}</div>}
    </li>
  );
}

/** "ok", "no" or "wait", with a sentence. */
function Check({ is, children }: { readonly is: "ok" | "no" | "wait"; readonly children: React.ReactNode }) {
  return <li className={styles[is]}><span role="img" aria-label={{ ok: "Done", no: "Not possible", wait: "Waiting" }[is]}>{{ ok: "✓", no: "✕", wait: "…" }[is]}</span> <span>{children}</span></li>;
}

function BeforeTheMerge({ request, tools }: { readonly request: PullRequest; readonly tools: Tools }) {
  const [{ builds, branches: { server } }] = useTools();
  const [merging, setMerging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const conflicts = useLoaded(`${server} ${request.head}`, () => tools.repository.conflictsWithMaster(request.head));
  const build = buildOf(request, builds);
  const isBuilding = !build || build.status === "waiting" || build.status === "running";
  const missing = whatIsMissing(request, builds, conflicts);
  const merge = async () => {
    setMerging(true);
    setProblem(await tools.requests.merge(request.number));
    setMerging(false);
  };
  return (
    <section className={styles.checks} aria-label="Before the merge">
      <ul>
        <Check is={isBuilding ? "wait" : build.status === "passed" ? "ok" : "no"}>
          {isBuilding ? "Build Mule is testing the branch." : build.status === "passed" ? `Build #${build.number} passed.` : `Build #${build.number} failed. Build Mule has the log.`}
        </Check>
        <Check is={request.approved ? "ok" : "wait"}>{request.approved ? "Marcus approved the change." : "Marcus is reading the change."}</Check>
        <Check is={!conflicts ? "wait" : conflicts.length > 0 ? "no" : "ok"}>
          {!conflicts ? `Looking for conflicts with ${MASTER}.` : conflicts.length > 0 ? `Conflicts with ${MASTER} in ${conflicts.map(fileName).join(", ")}.` : `No conflicts with ${MASTER}.`}
        </Check>
      </ul>
      <div>
        <button type="button" className={styles.main} disabled={missing !== null || merging} onClick={merge}>Merge into {MASTER}</button>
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
  const isBuilding = !build || build.status === "waiting" || build.status === "running";
  const hasBranch = commitOf(state, "server", request.branch) === request.head;
  return (
    <section className={styles.checks} aria-label="After the merge">
      <ul>
        <Check is="ok">{request.branch} is in {MASTER} since {describeSeconds(request.merged!.at)}.</Check>
        <Check is={isBuilding ? "wait" : build.status === "passed" ? "ok" : "no"}>
          {isBuilding ? `Build Mule is testing ${MASTER}, and puts it on the test site after that.`
            : build.status !== "passed" ? `Build #${build.number} of ${MASTER} failed, so the test site did not change.`
              : deployed === build.commit ? `Build #${build.number} is on the test site.` : `Build #${build.number} passed. The test site has a newer one by now.`}
        </Check>
      </ul>
      <div>
        {!isBuilding && build.status === "passed" && <button type="button" className={styles.main} onClick={() => game.send({ type: "browser/navigated", address: `${TEST_SITE}/customers` })}>Open the test site</button>}
        {hasBranch && <button type="button" onClick={() => void tools.git(() => tools.repository.deleteOnServer(request.branch))}>Delete {request.branch} on the server</button>}
      </div>
    </section>
  );
}

function Request({ number }: { readonly number: number }) {
  const [state, tools] = useTools();
  const request = state.requests?.find((other) => other.number === number);
  const { server } = state.branches;
  const change = useLoaded(request ? `${request.head} ${request.merged?.commit ?? server}` : "", async () =>
    request ? compare(tools, server, request.head, request.merged?.commit) : null);
  if (!request) {
    return <><h1>There is no pull request #{number}</h1><p>The list has all of them.</p></>;
  }
  return (
    <>
      <h1>{request.title} <small>#{request.number}</small></h1>
      <p className={styles.way}><span className={styles[request.status]}>{LOOKS[request.status]}</span> <b>{request.branch}</b> → <b>{MASTER}</b>, opened by {request.author}, {describeSeconds(request.openedAt)}</p>
      {request.text && <p className={styles.text}>{request.text}</p>}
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
  const [, number] = /^\/pulls\/(\d+)$/.exec(path) ?? [];
  const [, branch] = /^\/new\/(.+)$/.exec(path) ?? [];
  return (
    <div className={styles.site}>
      <header>
        <button type="button" onClick={() => onNavigate("/")}>Hitching Post</button>
        <span>customer-lookup</span>
        {state.refs && <small>{MASTER} is protected: a passed build, one approval, and then the merge.</small>}
      </header>
      <main>
        {!state.refs ? <NotYet /> : number ? <Request key={number} number={Number(number)} /> : branch ? <New key={branch} branch={branch} go={onNavigate} /> : <List go={onNavigate} />}
      </main>
    </div>
  );
}
