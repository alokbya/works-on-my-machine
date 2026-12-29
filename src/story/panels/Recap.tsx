import { useGame, useGameState, useOwnData } from "../../shared/hooks.ts";
import type { MissionId, MissionProgress } from "../../shared/missions.ts";
import { formatTime, WORKDAY_END } from "../../shared/time.ts";
import { writtenMissions } from "../score.ts";
import type { DayFacts, StoryState } from "../state.ts";
import styles from "./Recap.module.css";

const STATUS: Readonly<Record<MissionProgress["status"], string>> = {
  closed: "Closed",
  open: "Still open",
  waiting: "Not started",
};

export function TicketList() {
  const game = useGame();
  const missions = useGameState((state) => state.missions);
  return (
    <ul className={styles.tickets}>
      {writtenMissions(game.missions).map((id: MissionId) => {
        const { status, inReview, closedEarly } = missions[id];
        return (
          <li key={id} data-status={status}>
            <span className={styles.status}>{status !== "open" ? STATUS[status] : closedEarly ? "Not merged" : inReview ? "In review" : STATUS.open}</span>
            {/* The player has not seen the name of a ticket that never arrived. */}
            <span>{status === "waiting" ? "The next ticket in the queue" : game.missions[id]!.ticket.subject}</span>
          </li>
        );
      })}
    </ul>
  );
}

const times = (count: number, one: string, many: string): string | false => count > 0 && `${count} ${count === 1 ? one : many}`;

export function describeDay({ leftAt, builds, failedBuilds, searches, breaks, visits }: DayFacts): string {
  const failed = failedBuilds === builds ? (builds === 1 ? "which failed" : "all of which failed") : `${failedBuilds} of which failed`;
  const counted = [
    times(builds, "build", "builds") && `${times(builds, "build", "builds")}${failedBuilds > 0 ? `, ${failed}` : ""}`,
    times(searches, "web search", "web searches"),
    times(breaks, "break", "breaks"),
    times(visits, "visit to your desk", "visits to your desk"),
  ].filter(Boolean);
  const left = leftAt === null
    ? "You went home."
    : `You ${leftAt > WORKDAY_END ? "stayed until" : "went home at"} ${formatTime(leftAt)}.`;
  return [left, ...counted.map((text) => `${text}.`)].join(" ");
}

/** What really happened on Tuesday (STU-2). */
export function Recap() {
  const [{ facts }] = useOwnData<StoryState>("story");
  return (
    <section className={styles.recap} aria-label="What really happened">
      <h2>Yesterday, as it really was</h2>
      <TicketList />
      <p>{describeDay(facts)}</p>
    </section>
  );
}
