// What Story does without being on the screen: it starts the missions in order, notices when the player has seen a
// problem, tells the team's opinion about the introduction, and remembers the facts of the day.

import type { MissionId } from "../shared/missions.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { type Introduction, STAGES } from "../shared/story.ts";
import type { DayFacts, StoryState } from "./state.ts";

/** STU-1: the introduction affects what the team thinks. The larger effects are in People and time. */
export const INTRODUCTION_OPINION: Readonly<Record<Introduction, number>> = { confident: 5, modest: 2, joking: 3 };

/**
 * PC-11: whether the next ticket arrives as soon as there is a pull request for the last one, so that nobody has to wait
 * for a review. With false, it arrives when the last ticket is closed, as on days without pull requests.
 */
const NEXT_WHILE_IN_REVIEW = true;

/** One ticket to work on at a time. */
function startNextMission(game: Game): void {
  const { today, missions, story: { stage } } = game.getState();
  const needsPlayer = (id: MissionId) => missions[id].status === "open" && !missions[id].closedEarly && !(NEXT_WHILE_IN_REVIEW && missions[id].inReview);
  if (STAGES[stage].free && !today.some(needsPlayer)) {
    // A mission that nobody has written yet has no ticket, so it cannot start.
    const next = today.find((id) => missions[id].status === "waiting" && game.missions[id]);
    if (next) {
      game.send({ type: "mission/started", mission: next });
    }
  }
}

/** BRK-3: opening the page or the file that a mission names counts as seeing its problem. */
function noticeProblem(game: Game, event: "site/page-opened" | "code/file-opened", path: string): void {
  const { today, missions } = game.getState();
  const seen = (id: MissionId) => game.missions[id]?.problemSeenWhen.some((when) => when.event === event && when.path === path);
  const mission = today.find((id) => missions[id].status === "open" && !missions[id].problemSeen && seen(id));
  if (mission) {
    game.send({ type: "mission/problem-seen", mission });
  }
}

export function runTheDay(game: Game, own: OwnData<StoryState>): void {
  function count(...facts: (keyof Omit<DayFacts, "leftAt">)[]): void {
    const state = own.getState();
    const counted = Object.fromEntries(facts.map((fact) => [fact, state.facts[fact] + 1]));
    own.setState({ ...state, facts: { ...state.facts, ...counted } });
  }

  // Going home moves the clock to Wednesday, so the time on Tuesday has to be known before that.
  let tuesday = game.getState().clock.minutes;
  game.subscribe(() => {
    const { day, minutes } = game.getState().clock;
    if (day === "tuesday") {
      tuesday = minutes;
    }
  });

  game.listen((event) => {
    switch (event.type) {
      case "story/stage-entered":
      case "mission/in-review":
      case "mission/closed-early":
      case "mission/ticket-closed":
        startNextMission(game);
        break;
      case "site/page-opened":
      case "code/file-opened":
        noticeProblem(game, event.type, event.path);
        break;
      case "story/introduction-chosen":
        game.send({
          type: "opinion/changed",
          by: INTRODUCTION_OPINION[event.introduction],
          reason: `the ${event.introduction} introduction`,
        });
        break;
      case "story/left-office": {
        const state = own.getState();
        own.setState({ ...state, facts: { ...state.facts, leftAt: tuesday } });
        break;
      }
      case "pull-request/morning-over":
        own.setState({
          ...own.getState(),
          morning: { merged: event.merged.map(({ mission }) => mission), left: event.left.map(({ because }) => because), ...event.reopened && { reopened: event.reopened } },
        });
        break;
      case "code/built":
        count("builds", ...(event.outcome === "passed" ? [] : ["failedBuilds" as const]));
        break;
      case "web/searched":
        count("searches");
        break;
      case "break/finished":
        count("breaks");
        break;
      case "visit/arrived":
        count("visits");
        break;
    }
  });

  // A save from before the next mission was written has no open ticket.
  startNextMission(game);
}
