import { inFlight, type JobStatus } from "../shared/work.ts";
import { add, closeQuestion, plan } from "./messages.ts";
import { change, type Desk, now } from "./state.ts";
import { LAST_CHECK_IN } from "./timing.ts";

const LIMIT = 30;
type Option = { text: string; number: number; finish: boolean; disabled?: boolean };

/** Only the captured job can satisfy a commitment. Waiting on another push never moves the deadline. */
export function progressOption(desk: Desk, builds: readonly JobStatus[]): Option | undefined {
  const { report, question } = desk.own.getState();
  const state = desk.game.getState();
  if (state.story.stage !== "work" || state.clock.paused || state.people.visitor?.arrived) return;
  if (report) {
    const job = builds.find((b) => b.number === report.number && b.mission === report.mission);
    if (!job || state.missions[report.mission].status === "closed") return;
    const status = inFlight(job) ? "is still " + job.status : job.status;
    return {
      text: "Build #" + job.number + " " + status + ".",
      number: job.number,
      finish: true,
      disabled: inFlight(job) && now(desk) < report.until,
    };
  }
  if (now(desk) > LAST_CHECK_IN) return;
  const job = builds.findLast(
    (b) =>
      b.mission &&
      state.missions[b.mission].status === "open" &&
      inFlight(b) &&
      (!question || question.mission === b.mission) &&
      !desk.own.getState().used.includes("report/" + b.number),
  );
  if (!job) return;
  return { text: "I’ll report back when build #" + job.number + " finishes.", number: job.number, finish: false };
}

export function reportProgress(desk: Desk, number: number) {
  const { game, own } = desk;
  const builds = game.services.repository.work?.snapshot().builds ?? [];
  const option = progressOption(desk, builds);
  const job = builds.find((b) => b.number === number);
  if (!option || option.disabled || option.number !== number || !job?.mission) return;
  const at = now(desk);
  const { question, used } = own.getState();
  if (question?.mission === job.mission) {
    closeQuestion(desk, "Answered with a build update.");
    if (game.getState().people.visitor?.person === "diane") game.send({ type: "visit/ended", person: "diane" });
    change(desk, { dianeHeardAt: at });
  }
  add(desk, { conversation: "diane", from: "player", text: option.text, at, read: true, replies: [] });
  change(
    desk,
    option.finish
      ? { report: null }
      : { report: { number, mission: job.mission, until: at + LIMIT }, used: [...used, "report/" + number] },
  );
  plan(desk, {
    kind: "answer",
    from: "diane",
    text: !option.finish
      ? "All right. I’ll give it a minute."
      : job.status === "passed"
        ? "Thanks. Let me know what the test site says."
        : inFlight(job)
          ? "I’ll leave the machine to it."
          : "Thanks for telling me. What would you try next?",
    due: at + 1,
  });
}

export function waitingForBuild(desk: Desk) {
  const report = desk.own.getState().report;
  if (!report) return false;
  const builds = desk.game.services.repository.work?.snapshot().builds ?? [];
  const job = builds.find((b) => b.number === report.number && b.mission === report.mission);
  if (!job || desk.game.getState().missions[report.mission].status === "closed") {
    change(desk, { report: null });
    return false;
  }
  return now(desk) < report.until && inFlight(job);
}
