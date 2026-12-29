// The way of a change into the protected master (PC-11), with real Git objects and without the screen.

import { describe, expect, test, vi } from "vitest";
import type { SourceFiles } from "../shared/computer.ts";
import type { GameEvent } from "../shared/events.ts";
import type { MissionId, MissionProgress } from "../shared/missions.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { currentBranch, headOf } from "./branches.ts";
import type { CommitInfo } from "./git/objects.ts";
import { approvalsOf, checksOf, createPullRequests, isMerged, type PullRequest, whatIsMissing } from "./pull-requests.ts";
import { createReviews } from "./coworker-requests.ts";
import { createRepository } from "./repository.ts";
import { type DeveloperState, type MuleBuild, newDeveloperState } from "./state.ts";
import { coworker, describeSeconds, secondsNow } from "./story-date.ts";
import { createShell, type ShellTools } from "./terminal/shell.ts";

const START: SourceFiles = { "A.cs": "one\ntwo\nthree\n", "B.cs": "one\n" };

async function openDay(more: Partial<DeveloperState> = {}) {
  let state: DeveloperState = { ...newDeveloperState(), ...more };
  const bytes = new Map<string, Uint8Array>();
  const sent: GameEvent[] = [];
  const listeners: ((event: GameEvent) => void)[] = [];
  const missions: Record<string, MissionProgress> = {
    "mission-1": { status: "open", problemSeen: true, solved: false, hintsGiven: 0 }, "mission-2": { status: "waiting", problemSeen: false, solved: false, hintsGiven: 0 },
  };
  const story = { stage: "work" };
  /** What the rules in the core do with these events. */
  const progress = (event: GameEvent): Partial<Record<MissionId, Partial<MissionProgress>>> => {
    switch (event.type) {
      case "mission/in-review": return { [event.mission]: { inReview: true, hasRequest: true } };
      case "mission/needs-work": return { [event.mission]: { inReview: false, ...event.because !== "build" && { hasRequest: false, closedEarly: false } } };
      case "mission/closed-early": return { [event.mission]: { closedEarly: true } };
      case "mission/ticket-closed": return { [event.mission]: { status: "closed", inReview: false, hasRequest: false, closedEarly: false } };
      case "site/deployed": return Object.fromEntries(Object.keys(missions).map((id) => [id, { solved: event.solved.includes(id as MissionId), untested: event.untested?.includes(id as MissionId) }]));
      default: return {};
    }
  };
  const send = (event: GameEvent) => {
    sent.push(event);
    for (const [id, news] of Object.entries(progress(event))) {
      missions[id] = { ...missions[id]!, ...news };
    }
    listeners.forEach((listener) => listener(event));
    return true;
  };
  const game = {
    getState: () => ({ player: { fullName: "Alex Doe" }, clock: { day: "tuesday", minutes: 600 }, today: ["mission-1", "mission-2"], missions, story }), send,
    missions: { "mission-1": { ticket: { number: "TP-1", from: "diane", subject: "Loud" } }, "mission-2": { ticket: { number: "TP-12", from: "gwen", subject: "Quiet" } } },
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
  /** Which tickets the merged code solves, and for which ones only the test is missing. */
  const solves: MissionId[] = [];
  const untested: MissionId[] = [];
  /** Build Mule is done with everything, and tells the others. */
  const finishBuilds = async () => {
    for (const build of state.builds.filter(({ commit }) => !finished.has(commit))) {
      finished.add(build.commit);
      const passed = build.status === "passed";
      send({ type: "build-mule/finished", commit: build.commit, outcome: passed ? "passed" : "tests failed", ...build.branch && { branch: build.branch } });
      if (passed && !build.branch) {
        send({ type: "site/deployed", commit: build.commit, solved: solves, ...untested.length > 0 && { untested } });
      }
    }
  };
  const finished = new Set<string>();
  const repository = createRepository({
    game, own, whenReady, onPushed,
    onBranchPushed: (...news) => requests.pushed(...news),
    onDeleted: (branch) => { const request = requests.openFor(branch); request && requests.close(request.number); },
    ticketOf: (branch) => requests.ticketOf(branch),
  });
  const requests = createPullRequests({ game, own, repository, whenReady, onPushed: (commit) => onPushed(commit), finishBuilds, onChanged: (number) => void read.push(number) });
  /** The pull requests that Marcus got to read, one entry for each version. */
  const read: number[] = [];
  requests.start();
  const first = await (await repository.git()).commit(START, [], "Start", coworker("sam", secondsNow(game.getState())));
  own.setState({ ...state, files: START, committed: START, branches: { master: first, origin: first, server: first } });
  return {
    game, own, repository, requests, sent, outcome, first, missions, story, solves, untested, finishBuilds, read,
    listen: (event: GameEvent) => listeners.forEach((listener) => listener(event)),
    types: () => sent.map(({ type }) => type),
    state: () => state,
    edit: (files: SourceFiles) => own.setState({ ...state, files: { ...state.files, ...files } }),
    approve: (number: number) => send({ type: "pull-request/commented", number, from: "marcus", text: "Approved.", approves: true, replies: ["Good point."] }),
    askForChange: (number: number) => send({ type: "pull-request/commented", number, from: "marcus", text: "One thing.", asksForChange: true, file: "src/A.cs", line: 3, replies: ["It's fine.", "No time."] }),
    closeEarly: (mission: MissionId = "mission-1") => send({ type: "mission/closed-early", mission }),
    onServer: async () => repository.service.filesAt(state.branches.server),
  };
}
type Day = Awaited<ReturnType<typeof openDay>>;

/** Changes the last line of A.cs on a new branch, and pushes it. That opens a pull request. */
async function openRequest({ repository, requests, edit }: Day, branch = "TP-1", message = "Shout"): Promise<PullRequest> {
  await repository.startBranch(branch);
  edit({ "A.cs": "one\ntwo\nTHREE\n" });
  await repository.commit(message);
  await repository.push();
  return requests.openFor(branch)!;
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
    expect(sent.map(({ type }) => type)).toEqual(["code/committed", "pull-request/opened", "mission/in-review", "code/branch-pushed"]);
  });

  test("still takes a push on a day from before branches", async () => {
    const { repository, edit, state, sent } = await openDay({ refs: undefined, requests: undefined });
    edit({ "B.cs": "1\n" });
    expect(await repository.commit("Count")).toMatchObject({ next: "push" });
    expect(await repository.push()).toMatchObject({ good: true, outcome: "pushed", next: null });
    expect(state().branches.server).toBe(state().branches.master);
    expect(sent).toEqual([{ type: "code/committed", commit: state().branches.master }, { type: "code/pushed", commit: state().branches.master }]);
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
    expect(sent.slice(-2)).toEqual([{ type: "pull-request/merged", number, commit: merged!.commit }, { type: "code/pushed", commit: merged!.commit, mission: "mission-1" }]);
    expect(state().builds.at(-1)).toMatchObject({ commit: merged!.commit, branch: undefined });
    expect(isMerged(state())).toBe(true);
    await repository.deleteOnServer("TP-1");
    expect(isMerged(state())).toBe(true);
    expect(await requests.merge(number)).toBe("This pull request is merged.");
    await repository.push({ anyway: true });
    expect(await requests.open("TP-1")).toContain("already on master");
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
    expect(await repository.push()).toMatchObject({ good: true, text: expect.stringContaining(`Pull request #${number} has the new version`) });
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
    expect(await requests.open("empty")).toContain("The server has no branch empty");
    expect(await requests.open("master")).toContain("The server has no branch master");
    const request = await openRequest(day);
    expect(await requests.open("TP-1")).toMatchObject({ number: request.number });
    expect(day.state().requests).toHaveLength(1);
  });

  test("closes with its branch, or without a merge, and the next push opens it again", async () => {
    const day = await openDay();
    const { requests, repository, state, missions } = day;
    const { number } = await openRequest(day);
    requests.close(number);
    expect(missions["mission-1"]!.inReview).toBe(false);
    expect(await requests.merge(number)).toBe("This pull request is closed.");
    expect(await requests.open("TP-1")).toMatchObject({ number, status: "open" });
    expect(missions["mission-1"]!.inReview).toBe(true);
    await repository.deleteOnServer("TP-1");
    expect([state().requests!.map(({ status }) => status), missions["mission-1"]!.inReview]).toEqual([["closed"], false]);
    day.edit({ "B.cs": "1\n" });
    await repository.commit("Count");
    await repository.push();
    expect(state().requests).toMatchObject([{ number, status: "open", title: "Shout" }]);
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

describe("a change that Marcus asks for", () => {
  /** What the page says about the approval, and why the merge is not possible. */
  const says = async ({ state, repository }: Day, isLate = false) => {
    const [request] = state().requests!;
    const conflicts = await repository.conflictsWithMaster(request!.head);
    return [checksOf(request!, state().builds, conflicts, isLate)[1], whatIsMissing(request!, state().builds, conflicts, isLate)];
  };

  test("stops the merge until the player pushes something and Marcus has looked again", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.askForChange(number);
    expect(await says(day)).toEqual([{ is: "no", text: "Marcus asks for a change." }, "Marcus asks for a change. Push one to TP-1, or say why it stays as it is."]);
    expect(await day.requests.merge(number)).toContain("Marcus asks for a change.");
    day.edit({ "B.cs": "1\n" });
    await day.repository.commit("Do what Marcus says");
    await day.repository.push();
    expect(day.state().requests![0]!.comments).toMatchObject([{ asksForChange: true, file: "src/A.cs", line: 3 }]);
    expect(day.state().requests![0]!.comments[0]).not.toHaveProperty("replies");
    expect(await says(day)).toEqual([{ is: "wait", text: "Marcus is looking at it again." }, "Marcus is looking at it again."]);
    expect(day.read).toEqual([number, number]);
    day.approve(number);
    expect(await day.requests.merge(number)).toBeNull();
  });

  test("stays out when the player gives a reason, and then Marcus approves", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.askForChange(number);
    day.requests.reply(number, "No time.");
    expect(day.sent.at(-1)).toEqual({ type: "pull-request/replied", number, reply: "No time." });
    expect(day.state().requests![0]!.comments.map(({ from, replies }) => [from, replies])).toEqual([["marcus", undefined], ["player", undefined]]);
    expect((await says(day))[1]).toBe("Marcus is looking at it again.");
    day.approve(number);
    expect(await says(day)).toEqual([{ is: "ok", text: "Marcus Obi approved the change." }, null]);
  });

  test("comes before a build that still runs, and after one that failed", async () => {
    const day = await openDay();
    day.outcome.is = "running";
    const { number } = await openRequest(day);
    day.askForChange(number);
    expect((await says(day))[1]).toContain("Marcus asks for a change.");
    day.own.setState({ ...day.state(), builds: day.state().builds.map((build) => ({ ...build, status: "tests failed" }) as MuleBuild) });
    expect((await says(day))[1]).toContain("The build of this branch failed.");
  });

  test("can still be answered after the pull request was closed and opened again", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.askForChange(number);
    day.requests.close(number);
    await day.requests.open("TP-1");
    expect(day.state().requests![0]!.comments[0]!.replies).toHaveLength(2);
    day.requests.close(number);
    day.edit({ "B.cs": "1\n" });
    await day.repository.commit("Do what Marcus says");
    await day.repository.push();
    expect(day.state().requests![0]).toMatchObject({ number, status: "open" });
    expect(day.state().requests![0]!.comments[0]).not.toHaveProperty("replies");
  });
});

describe("a push to a branch", () => {
  test("opens a pull request with the first commit's words, and the next push updates it", async () => {
    const day = await openDay();
    const { repository, state, sent, read } = day;
    const request = await openRequest(day, "try-1", "Shout louder\n\nNobody heard it.");
    expect(request).toMatchObject({
      number: 1, repository: "customer-lookup", branch: "try-1", title: "Shout louder", text: "Nobody heard it.", author: "Alex Doe",
      reviewers: ["marcus", "sam"], ticket: "mission-1", status: "open", comments: [],
    });
    day.edit({ "B.cs": "1\n" });
    await repository.commit("Count");
    expect((await repository.push()).text).toContain("Pull request #1 has the new version");
    expect(state().requests).toMatchObject([{ number: 1, title: "Shout louder", head: headOf(state()) }]);
    expect(sent.filter(({ type }) => type === "pull-request/opened")).toHaveLength(1);
    expect(read).toEqual([1, 1]);
  });

  test("finds the ticket in the branch's name, in a message, or takes the one that the player works on", async () => {
    const ticketOf = async (branch: string, message: string) => {
      const day = await openDay();
      day.missions["mission-2"] = { status: "open", problemSeen: false, solved: false, hintsGiven: 0 };
      return (await openRequest(day, branch, message)).ticket;
    };
    expect(await ticketOf("tp-12-again", "TP-1: Shout")).toBe("mission-2");
    expect(await ticketOf("shout", "Shout for TP-12")).toBe("mission-2");
    expect(await ticketOf("HTTP-12", "Shout")).toBe("mission-1");
    expect(await ticketOf("TP-123", "Shout")).toBe("mission-1");
  });

  test("does not get an approval from the player, or from whoever wrote it", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    expect(approvalsOf({ author: "Alex Doe", comments: [{ from: "player", at: 0, text: "Fine.", approves: true }] })).toEqual([]);
    expect(approvalsOf({ author: "Sam Whitfield", comments: [{ from: "sam", at: 0, text: "Fine.", approves: true }] })).toEqual([]);
    expect(approvalsOf({ author: "Alex Doe", comments: [{ from: "sam", at: 0, text: "Fine.", approves: true }] })).toEqual(["sam"]);
    expect(await day.requests.merge(number)).toBe("Marcus is still reading.");
  });
});

describe("the ticket of a pull request", () => {
  test("closes by itself when the merged code solves it", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.approve(number);
    day.solves.push("mission-1");
    await day.requests.merge(number);
    expect(day.missions["mission-1"]!.status).toBe("open");
    await day.finishBuilds();
    expect(day.missions["mission-1"]!.status).toBe("closed");
    expect(day.types().filter((type) => type === "mission/ticket-closed")).toHaveLength(1);
  });

  test("stays open when the merged code does not solve it, and a second pull request can", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.approve(number);
    await day.requests.merge(number);
    await day.finishBuilds();
    expect(day.sent.at(-1)).toEqual({ type: "mission/needs-work", mission: "mission-1", because: "not solved" });
    expect(day.missions["mission-1"]).toMatchObject({ status: "open", inReview: false });
    const second = await openRequest(day, "TP-1-again").catch(() => undefined);
    expect(second, "the same change is on master already").toBeUndefined();
    day.edit({ "B.cs": "1\n" });
    await day.repository.commit("Count");
    await day.repository.push();
    expect(day.requests.openFor("TP-1-again")).toMatchObject({ number: 2, ticket: "mission-1" });
    day.approve(2);
    day.solves.push("mission-1");
    await day.requests.merge(2);
    await day.finishBuilds();
    expect(day.missions["mission-1"]!.status).toBe("closed");
  });

  test("stays open when only the test is missing that the ticket asks for, and closes after a second pull request", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.approve(number);
    day.untested.push("mission-1");
    await day.requests.merge(number);
    await day.finishBuilds();
    expect(day.sent.at(-1)).toEqual({ type: "mission/needs-work", mission: "mission-1", because: "no test" });
    expect(day.missions["mission-1"]).toMatchObject({ status: "open", inReview: false });
    await day.repository.startBranch("TP-1-test");
    day.edit({ "B.cs": "a test\n" });
    await day.repository.commit("Test the limit");
    await day.repository.push();
    day.approve(2);
    day.untested.pop();
    day.solves.push("mission-1");
    await day.requests.merge(2);
    await day.finishBuilds();
    expect(day.missions["mission-1"]!.status).toBe("closed");
  });

  test("closed before the merge, it counts when the merged code solves it", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.closeEarly();
    expect(day.missions["mission-1"]).toMatchObject({ status: "open", closedEarly: true });
    day.approve(number);
    day.solves.push("mission-1");
    await day.requests.merge(number);
    await day.finishBuilds();
    expect(day.missions["mission-1"]).toMatchObject({ status: "closed", closedEarly: false });
    expect(day.types()).not.toContain("mission/needs-work");
  });

  test.each([["not solved", false], ["no test", true]] as const)("closed before the merge, it opens again when the merged code is \"%s\"", async (because, isUntested) => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.closeEarly();
    day.approve(number);
    if (isUntested) {
      day.untested.push("mission-1");
    }
    await day.requests.merge(number);
    await day.finishBuilds();
    expect(day.sent.at(-1)).toEqual({ type: "mission/needs-work", mission: "mission-1", because, reopened: true });
    expect(day.missions["mission-1"]).toMatchObject({ status: "open", closedEarly: false, hasRequest: false });
  });

  test("closed before the merge, it opens again without its pull request, and when the build of master fails", async () => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.closeEarly();
    day.requests.close(number);
    expect(day.sent.at(-1)).toEqual({ type: "mission/needs-work", mission: "mission-1", because: "closed", reopened: true });
    await day.requests.open("TP-1");
    day.closeEarly();
    day.approve(number);
    day.outcome.is = "tests failed";
    await day.requests.merge(number);
    await day.finishBuilds();
    expect(day.sent.at(-1)).toEqual({ type: "mission/needs-work", mission: "mission-1", because: "master", reopened: true });
  });

  test("closed before the merge, it stays closed while the build of its branch is red, because the pull request is still there", async () => {
    const day = await openDay();
    day.outcome.is = "tests failed";
    await openRequest(day);
    day.closeEarly();
    await day.finishBuilds();
    expect(day.sent.at(-1)).toEqual({ type: "mission/needs-work", mission: "mission-1", because: "build" });
    expect(day.missions["mission-1"]).toMatchObject({ closedEarly: true, hasRequest: true });
  });

  test("comes back to the player when the build of the branch fails", async () => {
    const day = await openDay();
    day.outcome.is = "tests failed";
    await openRequest(day);
    expect(day.missions["mission-1"]!.inReview).toBe(true);
    await day.finishBuilds();
    expect(day.sent.at(-1)).toEqual({ type: "mission/needs-work", mission: "mission-1", because: "build" });
  });
});

describe("Wednesday morning", () => {
  const over = (day: Day) => vi.waitFor(() => {
    const event = day.sent.findLast(({ type }) => type === "pull-request/morning-over");
    expect(event).toBeDefined();
    return event!;
  });
  const goHome = (day: Day) => {
    day.story.stage = "final-standup";
    day.sent.push({ type: "story/left-office" });
    day.listen({ type: "story/left-office" });
    return over(day);
  };

  test("after 5 pm, nobody approves, but Marcus reads and merges what is left before the standup", async () => {
    const day = await openDay();
    day.story.stage = "late";
    day.solves.push("mission-1");
    const { number } = await openRequest(day);
    expect(await day.requests.merge(number)).toContain("Marcus is in early tomorrow");
    expect(await goHome(day)).toEqual({ type: "pull-request/morning-over", merged: [{ number, mission: "mission-1" }], left: [] });
    const [request] = day.state().requests!;
    expect(request).toMatchObject({ status: "merged", merged: { by: "marcus" }, comments: [{ from: "marcus", approves: true }] });
    expect(describeSeconds(request!.merged!.at)).toContain("7:17");
    const [merged] = await (await day.repository.git()).log(day.state().branches.server, 1);
    expect(merged!.author.name).toBe("Marcus Obi");
    expect((await day.onServer())["A.cs"]).toBe("one\ntwo\nTHREE\n");
    expect(day.missions["mission-1"]!.status).toBe("closed");
  });

  test.each([
    ["has no answer yet", () => {}, "I asked for a change yesterday, and then it was five."],
    ["got a reason after 5 pm", (day: Day) => day.requests.reply(1, "No time."), "I read your reason"],
    ["got a push after 5 pm", async (day: Day) => { day.edit({ "B.cs": "1\n" }); await day.repository.commit("Do it"); await day.repository.push(); }, "You pushed something after I asked"],
  ] as const)("merges a pull request in any case when his request %s, so that no ticket is lost", async (_name, act, says) => {
    const day = await openDay();
    const { number } = await openRequest(day);
    day.askForChange(number);
    day.solves.push("mission-1");
    day.story.stage = "late";
    expect(await day.requests.merge(number)).toContain("He has gone home, so it can wait");
    await act(day);
    expect(await goHome(day)).toMatchObject({ merged: [{ number, mission: "mission-1" }], left: [] });
    expect(day.state().requests![0]!.comments.at(-1)).toMatchObject({ approves: true, text: expect.stringContaining(says) });
    expect(day.missions["mission-1"]!.status).toBe("closed");
  });

  test("counts a ticket that was closed before the merge, if his merge solves it, and opens it again if not", async () => {
    for (const solves of [true, false]) {
      const day = await openDay();
      await openRequest(day);
      day.closeEarly();
      if (solves) {
        day.solves.push("mission-1");
      }
      const event = await goHome(day);
      expect(event).toMatchObject({ merged: [{ mission: "mission-1" }] });
      expect("reopened" in event ? event.reopened : undefined).toEqual(solves ? undefined : ["mission-1"]);
      expect(day.missions["mission-1"]).toMatchObject({ status: solves ? "closed" : "open", closedEarly: false });
    }
  });

  test("opens a closed ticket again when he could not merge its pull request", async () => {
    const day = await openDay();
    day.outcome.is = "tests failed";
    await openRequest(day);
    day.closeEarly();
    expect(await goHome(day)).toEqual({ type: "pull-request/morning-over", merged: [], left: [{ number: 1, mission: "mission-1", because: "build" }], reopened: ["mission-1"] });
    expect(day.sent.filter(({ type }) => type === "mission/needs-work").at(-1)).toEqual({ type: "mission/needs-work", mission: "mission-1", because: "not merged", reopened: true });
    expect(day.missions["mission-1"]).toMatchObject({ status: "open", closedEarly: false });
  });

  test("leaves a red build and a conflict open", async () => {
    const day = await openDay();
    await openRequest(day);
    await day.repository.switchTo("master");
    await day.repository.startBranch("TP-12");
    day.outcome.is = "tests failed";
    day.edit({ "B.cs": "1\n" });
    await day.repository.commit("Count");
    await day.repository.push();
    await day.repository.pushByCoworker("sam", "sam", "Three is 3", { "A.cs": "one\ntwo\n3\n" });
    expect(await goHome(day)).toMatchObject({ merged: [], left: [{ number: 1, because: "conflict" }, { number: 2, because: "build" }] });
    expect(day.missions["mission-1"]!.status).toBe("open");
  });

  test("is over at once when there is nothing to read, also on a day from before branches", async () => {
    for (const more of [{}, { refs: undefined, requests: undefined }]) {
      const day = await openDay(more);
      void goHome(day);
      expect(day.sent.at(-1)).toEqual({ type: "pull-request/morning-over", merged: [], left: [] });
      expect(day.state().morningIsOver).toBe(true);
    }
  });
});

describe("the hitch command of Rash", () => {
  const openShell = ({ game, own, repository, requests }: Day) => {
    const tools = { repository, requests, reviews: createReviews({ game, own }), whenReady: async () => {}, git: (command: () => Promise<unknown>) => command(), ticketNumber: () => "TP-1" };
    const shell = createShell(game, tools as unknown as ShellTools, own.getState, (change) => own.setState({ ...own.getState(), ...change }));
    return async (line: string) => {
      const { text, exitCode } = await shell.run(line);
      return `${text.replace(/\u001b\[\d*m/g, "")}[${exitCode}]`;
    };
  };

  test("takes a change from the push to the merge without the website", async () => {
    const day = await openDay();
    const run = openShell(day);
    expect(await run("hitch list")).toBe("There are no pull requests yet. A push to a branch opens one.\n[0]");
    expect(await run("hitch show")).toBe("hitch: master has no pull request. Go to a branch, or give a number.\n[1]");
    await run("git checkout -b TP-1 && sed -i 's/three/THREE/' A.cs && git commit -am 'TP-1: Shout'");
    expect(await run("git push -u origin TP-1")).toContain("remote: Pull request #1 is open. Build Mule tests it, and Marcus reads it:\nremote: \nremote:     hitch show 1\n");
    expect(await run("hitch list")).toBe("#1   open    TP-1  TP-1: Shout\n[0]");
    const before = await run("hitch show");
    for (const part of ["Pull request #1: TP-1: Shout", "TP-1 -> master, by Alex Doe", "[x] Build #1 passed.", "[ ] Marcus is reading", "[x] No conflicts with master.", "Marcus is still reading."]) {
      expect(before).toContain(part);
    }
    expect(await run("hitch merge")).toBe("hitch: Marcus is still reading.\n[1]");
    expect(await run("hitch approve")).toContain("You cannot approve your own pull request.");
    day.approve(1);
    expect(await run("hitch show 1")).toMatch(/Marcus Obi, .+ \(approved\)\n {4}Approved\.\n\n {4}1 {2}Good point\.\n\nAnswer with: hitch reply 1 1\n\[0\]$/);
    expect(await run("hitch reply 2")).toBe('hitch: Which answer? "hitch show 1" has them, from 1 to 1.\n[1]');
    expect(await run("hitch reply 1 1")).toBe("You: Good point.\n[0]");
    expect(await run("hitch reply 1")).toBe("hitch: There is nothing to answer.\n[1]");
    const diff = await run("hitch diff");
    expect(diff).toContain("diff --git a/A.cs b/A.cs");
    expect(diff).toContain("-three\n+THREE");
    expect(await run("hitch merge #1")).toMatch(/^Merged pull request #1 into master \([0-9a-f]{7}\)\.\nBuild Mule tests master/);
    expect(await run("hitch show")).toContain("Merged as ");
    expect(await run("hitch diff 1"), "after the merge").toBe(diff);
    expect((await day.onServer())["A.cs"]).toBe("one\ntwo\nTHREE\n");
  });

  test("shows a change that Marcus asks for, and takes a reason", async () => {
    const day = await openDay();
    const run = openShell(day);
    await openRequest(day);
    day.askForChange(1);
    const shown = await run("hitch show");
    expect(shown).toContain("[!] Marcus asks for a change.");
    expect(shown).toMatch(/Marcus Obi, .+ \(asks for a change\)\n {4}A\.cs, line 3\n\n {4}One thing\.\n\n {4}1 {2}It's fine\.\n {4}2 {2}No time\.\n\nAnswer with: hitch reply 1 1\n\[0\]$/);
    expect(await run("hitch merge")).toBe("hitch: Marcus asks for a change. Push one to TP-1, or say why it stays as it is.\n[1]");
    expect(await run("hitch reply 2")).toBe("You: No time.\n[0]");
    expect(await run("hitch merge")).toBe("hitch: Marcus is looking at it again.\n[1]");
  });

  test("lists the tickets, and closes one before the merge", async () => {
    const day = await openDay();
    const run = openShell(day);
    expect(await run("hitch ticket")).toBe("TP-1  Open       Loud\n[0]");
    expect(await run("hitch ticket close")).toMatch(/^hitch: Diane .+ tried the test site, and the problem is still there\./);
    await openRequest(day);
    expect(await run("hitch ticket")).toBe("TP-1  In review  Loud\n[0]");
    expect(await run("hitch ticket close tp-1")).toBe("TP-1 is closed.\nYour fix is not on test.thirdprairie.example yet. It counts after the merge, when the test site is right. If it isn't, the ticket opens again.\n[0]");
    expect(await run("hitch ticket")).toBe("TP-1  Closed     Loud\n[0]");
    expect(await run("hitch ticket close")).toBe("hitch: TP-1 is closed already.\n[1]");
    expect(await run("hitch ticket close TP-12"), "it has not arrived yet").toBe('hitch: You have no ticket TP-12. "hitch ticket" shows the ones that you have.\n[1]');
    expect(await run("hitch ticket open")).toBe("hitch: 'open' is nothing that hitch can do with a ticket. See 'hitch help'.\n[1]");
    expect(await run("hitch show")).toContain("Ticket TP-1: Loud (closed)");
    day.approve(1);
    expect(await run("hitch merge")).toContain("If that solves TP-1, the ticket stays closed.");
  });

  test("closes and opens again, and says what is wrong", async () => {
    const day = await openDay();
    const run = openShell(day);
    await openRequest(day);
    expect(await run("hitch close")).toBe("Pull request #1 is closed, and master stays as it was.\n[0]");
    expect(await run("hitch close 1")).toBe("hitch: Pull request #1 is closed already.\n[1]");
    expect(await run("hitch open")).toBe("Pull request #1 is open.\n[0]");
    expect(await run("hitch show 7")).toBe("hitch: There is no pull request #7.\n[1]");
    expect(await run("hitch show x")).toBe("hitch: 'x' is not a number.\n[1]");
    expect(await run("hitch dance")).toBe("hitch: 'dance' is not a hitch command. See 'hitch help'.\n[1]");
    await day.repository.pushByCoworker("sam", "sam", "Three is 3", { "A.cs": "one\ntwo\n3\n" });
    expect(await run("hitch merge")).toMatch(/A\.cs was changed on master too[^]+\n\n {4}git pull origin master\n\[1\]$/);
    expect(await run("hitch")).toContain("usage: hitch <command> [number]");
  });

  test("waits for the night on a day from before branches", async () => {
    const run = openShell(await openDay({ refs: undefined, requests: undefined }));
    expect(await run("hitch list")).toBe("hitch: IT switches pull requests on overnight. Until then, push to master as always.\n[1]");
  });
});

test("a pull request from the first version of PC-11 gets its ticket", async () => {
  const day = await openDay({
    requests: [{ number: 1, branch: "TP-1", title: "Shout", text: "", author: "Alex Doe", openedAt: 0, head: "a", status: "open", comments: [] }],
  });
  expect(day.state().requests).toMatchObject([{ repository: "customer-lookup", ticket: "mission-1" }]);
});
