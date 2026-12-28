// The way of a change into the protected master (PC-11), with real Git objects and without the screen.

import { describe, expect, test } from "vitest";
import type { SourceFiles } from "../shared/computer.ts";
import type { GameEvent } from "../shared/events.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { currentBranch, headOf } from "./branches.ts";
import type { CommitInfo } from "./git/objects.ts";
import { createPullRequests, isMerged, type PullRequest } from "./pull-requests.ts";
import { createRepository } from "./repository.ts";
import { type DeveloperState, type MuleBuild, newDeveloperState } from "./state.ts";
import { coworker, secondsNow } from "./story-date.ts";

const START: SourceFiles = { "A.cs": "one\ntwo\nthree\n", "B.cs": "one\n" };

async function openDay(more: Partial<DeveloperState> = {}) {
  let state: DeveloperState = { ...newDeveloperState(), ...more };
  const bytes = new Map<string, Uint8Array>();
  const sent: GameEvent[] = [];
  const listeners: ((event: GameEvent) => void)[] = [];
  const send = (event: GameEvent) => {
    sent.push(event);
    listeners.forEach((listener) => listener(event));
    return true;
  };
  const game = {
    getState: () => ({ player: { fullName: "Alex Doe" }, clock: { day: "tuesday", minutes: 600 } }), send,
    listen: (listener: (event: GameEvent) => void) => void listeners.push(listener),
  } as unknown as Game;
  const own = {
    getState: () => state,
    setState: (next: DeveloperState) => { state = next; },
    files: { names: () => [...bytes.keys()], read: (name: string) => bytes.get(name), write: (name: string, data: Uint8Array) => void bytes.set(name, data), remove: (name: string) => void bytes.delete(name) },
  } as unknown as OwnData<DeveloperState>;
  const whenReady = async () => {};
  /** Build Mule, which lets everything pass unless it is told otherwise. */
  const outcome: { is: MuleBuild["status"] } = { is: "passed" };
  const onPushed = ({ commit }: CommitInfo, branch?: string) =>
    own.setState({ ...state, builds: [...state.builds, { number: state.builds.length + 1, commit, branch, status: outcome.is } as MuleBuild] });
  const repository = createRepository({ game, own, whenReady, onPushed });
  const requests = createPullRequests({ game, own, repository, whenReady, onPushed, onChanged: () => {} });
  requests.start();
  const first = await (await repository.git()).commit(START, [], "Start", coworker("sam", secondsNow(game.getState())));
  own.setState({ ...state, files: START, committed: START, branches: { master: first, origin: first, server: first } });
  return {
    repository, requests, sent, outcome, first,
    state: () => state,
    edit: (files: SourceFiles) => own.setState({ ...state, files: { ...state.files, ...files } }),
    approve: (number: number) => send({ type: "pull-request/commented", number, from: "marcus", text: "Approved.", approves: true, replies: ["Good point."] }),
    onServer: async () => repository.service.filesAt(state.branches.server),
  };
}
type Day = Awaited<ReturnType<typeof openDay>>;

/** Changes the last line of A.cs on a new branch, pushes it and opens a pull request. */
async function openRequest({ repository, requests, edit }: Day, branch = "TP-1"): Promise<PullRequest> {
  await repository.startBranch(branch);
  edit({ "A.cs": "one\ntwo\nTHREE\n" });
  await repository.commit("Shout");
  await repository.push();
  return await requests.open(branch, "Shout", "") as PullRequest;
}

describe("a protected master", () => {
  test("refuses the player's push, and the commits come along to a new branch", async () => {
    const { repository, edit, state, first, sent } = await openDay();
    edit({ "B.cs": "1\n" });
    expect(await repository.commit("Count")).toMatchObject({ good: true, next: "branch" });
    expect(await repository.push()).toMatchObject({ good: false, outcome: "protected", next: "branch" });
    expect(state().branches.server).toBe(first);
    expect(await repository.startBranch("TP-1")).toMatchObject({ good: true, next: "push" });
    expect(await repository.push()).toMatchObject({ good: true, outcome: "pushed", next: "request" });
    expect(sent.map(({ type }) => type)).toEqual(["code/committed", "code/branch-pushed"]);
  });

  test("still takes a push on a day from before branches", async () => {
    const { repository, edit, state, sent } = await openDay({ refs: undefined, requests: undefined });
    edit({ "B.cs": "1\n" });
    expect(await repository.commit("Count")).toMatchObject({ next: "push" });
    expect(await repository.push()).toMatchObject({ good: true, outcome: "pushed", next: null });
    expect(state().branches.server).toBe(state().branches.master);
    expect(sent.at(-1)!.type).toBe("code/pushed");
    expect(state()).not.toHaveProperty("refs.current");
  });
});

test("a new branch without a commit gets to the server with Rash, but nobody takes it for a change", async () => {
  const { repository, state, sent, first } = await openDay();
  await repository.startBranch("TP-1");
  expect((await repository.push()).outcome).toBe("nothing new");
  expect(await repository.push({ anyway: true })).toMatchObject({ good: true, outcome: "pushed" });
  expect(state().refs!.server).toEqual({ "TP-1": first });
  expect([sent, state().builds]).toEqual([[], []]);
});

describe("a new branch in Studio", () => {
  test("begins at the newest master, and changes come along", async () => {
    const { repository, edit, state } = await openDay();
    await repository.pushByCoworker("sam", "sam", "New file", { "C.cs": "new\n" });
    edit({ "B.cs": "1\n" });
    expect((await repository.startBranch("TP-1")).good).toBe(true);
    expect(currentBranch(state())).toBe("TP-1");
    expect(headOf(state())).toBe(state().branches.server);
    expect(state().files).toEqual({ ...START, "B.cs": "1\n", "C.cs": "new\n" });
  });

  test("begins at the player's master when the newest one is in the way of the changes", async () => {
    const { repository, edit, state, first } = await openDay();
    await repository.pushByCoworker("sam", "sam", "Theirs", { "B.cs": "theirs\n" });
    edit({ "B.cs": "mine\n" });
    expect((await repository.startBranch("TP-1")).good).toBe(true);
    expect([headOf(state()), state().files["B.cs"]]).toEqual([first, "mine\n"]);
  });

  test("needs a name that Git takes, and that is free", async () => {
    const { repository } = await openDay();
    for (const name of ["", "a b", "-x", "a..b", "x/", "master"]) {
      expect((await repository.startBranch(name)).outcome, name).toBe("bad name");
    }
  });

  test("goes away only when its commits are somewhere else, or on purpose", async () => {
    const day = await openDay();
    const { repository, edit } = day;
    await repository.startBranch("TP-1");
    edit({ "B.cs": "1\n" });
    await repository.commit("Count");
    expect((await repository.deleteBranch("TP-1")).good, "the current branch").toBe(false);
    await repository.switchTo("master");
    expect((await repository.deleteBranch("TP-1")).outcome).toBe("not merged");
    expect((await repository.deleteBranch("TP-1", true)).outcome).toBe("deleted");
    expect(day.state().refs).toMatchObject({ local: {}, previous: null });
  });
});

describe("a pull request", () => {
  test("needs a build that passed and Marcus's approval, and then the server merges it", async () => {
    const day = await openDay();
    const { requests, repository, outcome, state, approve, onServer, sent, first } = day;
    outcome.is = "running";
    const { number, head } = await openRequest(day);
    expect(await requests.merge(number)).toContain("Build Mule is still testing");
    day.edit({ "B.cs": "1\n" });
    outcome.is = "tests failed";
    await repository.commit("Count");
    await repository.push();
    expect(state().requests![0]!.head).not.toBe(head);
    expect(await requests.merge(number)).toContain("failed");
    day.edit({ "B.cs": "2\n" });
    outcome.is = "passed";
    await repository.commit("Count again");
    await repository.push();
    expect(await requests.merge(number)).toBe("Marcus is still reading.");
    approve(number);
    expect(await onServer()).toEqual(START);
    expect(await requests.merge(number)).toBeNull();
    expect(await onServer()).toEqual({ "A.cs": "one\ntwo\nTHREE\n", "B.cs": "2\n" });
    const { log } = await repository.git();
    const [merged] = await log(state().branches.server, 1);
    expect(merged).toMatchObject({ parents: [first, headOf(state())], message: expect.stringContaining("Merge branch 'TP-1' (pull request #1)") });
    expect(sent.slice(-2)).toEqual([{ type: "pull-request/merged", number, commit: merged!.commit }, { type: "code/pushed", commit: merged!.commit }]);
    expect(state().builds.at(-1)).toMatchObject({ commit: merged!.commit, branch: undefined });
    expect(isMerged(state())).toBe(true);
    await repository.deleteOnServer("TP-1");
    expect(isMerged(state())).toBe(true);
    expect(await requests.merge(number)).toBe("This pull request is merged.");
    await repository.push({ anyway: true });
    expect(await requests.open("TP-1", "Again", "")).toContain("already on master");
    day.edit({ "B.cs": "3\n" });
    await repository.commit("One more");
    expect(isMerged(state())).toBe(false);
  });

  test("shows a conflict with a coworker, and goes on after the branch is up to date", async () => {
    const day = await openDay();
    const { requests, repository, state, approve, onServer } = day;
    const { number } = await openRequest(day);
    approve(number);
    await repository.pushByCoworker("sam", "sam", "Three is 3", { "A.cs": "one\ntwo\n3\n" });
    expect(state().requests!.at(-1)).toMatchObject({ number: 2, author: "Sam Whitfield", status: "merged" });
    expect(await requests.merge(number)).toContain("A.cs was changed on master too");
    expect(await repository.updateFromMaster()).toMatchObject({ outcome: "conflicts", next: "decide" });
    expect(state().files["A.cs"]).toBe("one\ntwo\n<<<<<<< TP-1\nTHREE\n=======\n3\n>>>>>>> origin/master\n");
    expect((await repository.switchTo("master")).outcome).toBe("merge not finished");
    day.edit({ "A.cs": "one\ntwo\nTHREE\n3\n" });
    expect(await repository.commit(state().merge!.message!)).toMatchObject({ good: true, next: "push" });
    expect(await repository.push()).toMatchObject({ good: true, next: null });
    expect(await requests.merge(number)).toBeNull();
    expect((await onServer())["A.cs"]).toBe("one\ntwo\nTHREE\n3\n");
  });

  test("is merged without the player's help when a coworker changed something else", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.approve(number);
    await day.repository.pushByCoworker("sam", "sam", "New file", { "C.cs": "new\n" });
    expect(await day.requests.merge(number)).toBeNull();
    expect(await day.onServer()).toEqual({ ...START, "A.cs": "one\ntwo\nTHREE\n", "C.cs": "new\n" });
  });

  test("opens once for each branch, and only for one that has something new", async () => {
    const day = await openDay();
    const { requests, repository } = day;
    await repository.startBranch("empty");
    expect(await requests.open("empty", "Nothing", "")).toContain("The server has no branch empty");
    expect(await requests.open("master", "Nothing", "")).toContain("The server has no branch master");
    const request = await openRequest(day);
    expect(await requests.open("TP-1", "Again", "")).toMatchObject({ number: request.number });
    expect(await requests.open("TP-1", "", "")).toMatchObject({ number: request.number });
  });

  test("closes with its branch, or without a merge, and a new one can follow", async () => {
    const day = await openDay();
    const { requests, repository, state } = day;
    const { number } = await openRequest(day);
    requests.close(number);
    expect(await requests.merge(number)).toBe("This pull request is closed.");
    const second = await requests.open("TP-1", "Again", "") as PullRequest;
    expect(second.number).toBe(number + 1);
    await repository.deleteOnServer("TP-1");
    expect(state().requests!.map(({ status }) => status)).toEqual(["closed", "closed"]);
  });

  test("keeps the player's answer, and takes the buttons away", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.approve(number);
    day.requests.reply(number, "Something that nobody offered.");
    day.requests.reply(number, "Good point.");
    day.requests.reply(number, "Good point.");
    expect(day.state().requests![0]!.comments.map(({ from, text, replies }) => [from, text, replies])).toEqual([
      ["marcus", "Approved.", undefined], ["player", "Good point.", undefined],
    ]);
    expect(day.sent.at(-1)).toEqual({ type: "pull-request/replied", number, reply: "Good point." });
  });
});
