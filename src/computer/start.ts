// What the computer does while nobody looks at it: it keeps track of windows, the browser's history and notices.

import type { ToolId } from "../shared/computer.ts";
import { nameOf, programFor } from "../shared/disk.ts";
import type { GameEvent, GameEventOf } from "../shared/events.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { PEOPLE } from "../shared/people.ts";
import { canCrash, isComputerDown, REQUESTS_SITE } from "../shared/state.ts";
import { BLUE_SCREEN_LASTS, LAST_CRASH, RESTART_LASTS, type StoryMinutes } from "../shared/time.ts";
import { newSheets, openFile } from "./blotter/sheets.ts";
import type { ComputerState } from "./state.ts";
import { opened } from "./windows.ts";

/** In story minutes: 0.8 is about eight seconds. */
const NOTICE_STAYS = 0.8;
const MOST_NOTICES = 3;
const LONGEST_HISTORY = 50;
/** In story minutes. A build that takes longer than this has failed without a word, and the crash waits no more. */
const LONGEST_BUILD = 10;

const failures = {
  "tests failed": "a test failed",
  "did not compile": "the code does not compile",
  "stopped": "the code ran for too long",
};

/** PC-11: why a ticket that the player had closed is open again. */
const REOPENED: Readonly<Record<GameEventOf<"mission/needs-work">["because"], string>> = {
  "build": "The build failed.",
  "closed": "Its pull request was closed without a merge.",
  "not merged": "Its pull request is not merged.",
  "master": "The build of master failed.",
  "not solved": "The test site still has the problem.",
  "no test": "The test that it asks for is missing.",
};

export function startComputer(game: Game, own: OwnData<ComputerState>): void {
  const update = (change: Partial<ComputerState>) => own.setState({ ...own.getState(), ...change });

  function notify(title: string, text: string, tool: ToolId, address?: string): void {
    const { notices } = own.getState();
    const until = game.getState().clock.minutes + NOTICE_STAYS;
    const id = (notices.at(-1)?.id ?? 0) + 1;
    update({ notices: [...notices, { id, title, text, tool, until, ...address && { address } }].slice(-MOST_NOTICES) });
  }

  /** What builds right now, and since when. A crash does not take that away from the player (PC-6). */
  const building = new Map<"here" | "build-mule", StoryMinutes>();

  /** PC-6: a planned crash waits for a good moment. After that, and after "Restart", the computer starts by itself. */
  function crashOrRestart(at: StoryMinutes): void {
    const { crash, power } = game.getState().computer;
    if (power?.phase === "restarting") {
      if (at >= power.since + RESTART_LASTS) {
        game.send({ type: "power/on" });
      }
    } else if (crash?.phase === "planned") {
      const isBuilding = [...building.values()].some((since) => at < since + LONGEST_BUILD);
      if (at >= crash.since && at <= LAST_CRASH && !isBuilding && canCrash(game.getState())) {
        game.send({ type: "computer/crashed" });
      }
    } else if (crash?.phase === "blue" && at >= crash.since + BLUE_SCREEN_LASTS) {
      game.send({ type: "computer/restarting" });
    } else if (crash?.phase === "restarting" && at >= crash.since + RESTART_LASTS) {
      game.send({ type: "computer/ready" });
    }
  }

  /** PC-8: a folder opens in Files, and a note in Blotter. Developer tools opens the bank's code. */
  function openPath(path: string): void {
    const contents = game.services.disk.contents();
    switch (programFor(contents, path)) {
      case "files":
        update({ folder: path });
        game.send({ type: "computer/tool-opened", tool: "files" });
        break;
      case "notepad": {
        const blotter = openFile(own.getState().blotter ?? newSheets, path, contents.files[path]!);
        if (typeof blotter === "string") {
          notify("Blotter", blotter, "notepad");
        } else {
          update({ blotter });
        }
        game.send({ type: "computer/tool-opened", tool: "notepad" });
        break;
      }
      case null:
        notify("Files", `${nameOf(path)} is a compiled program. Nothing on this computer can read it.`, "files");
    }
  }

  function hear(event: GameEvent): void {
    const { clock, computer, player } = game.getState();
    const { browser, closedAt } = own.getState();
    switch (event.type) {
      case "clock/minute-passed":
        crashOrRestart(event.minutes);
        break;
      case "computer/crashed":
      case "power/off":
        update({ windows: [], taskBar: [], minimized: [], notices: [] });
        break;
      case "power/starting": // What arrived while the computer was off is still waiting.
        update({ windows: [], taskBar: [], minimized: [] });
        break;
      case "computer/ready":
      case "power/on":
      case "power/awake": {
        // What arrived in the meantime shows up now.
        const until = clock.minutes + NOTICE_STAYS;
        update({ notices: own.getState().notices.map((notice) => ({ ...notice, until })) });
        break;
      }
      case "code/build-started":
        building.set("here", clock.minutes);
        break;
      case "code/built":
        building.delete("here");
        break;
      case "build-mule/started":
        building.set("build-mule", clock.minutes);
        break;
      case "computer/tool-opened":
        update(opened(own.getState(), event.tool));
        break;
      case "disk/opened":
        if (!event.inRash) { // Developer tools has Rash.
          openPath(event.path);
        }
        break;
      case "browser/navigated":
        // The back button moves in the history first, so then the address is already the current one.
        if (browser.history[browser.at] !== event.address) {
          const history = [...browser.history.slice(0, browser.at + 1), event.address].slice(-LONGEST_HISTORY);
          update({ browser: { history, at: history.length - 1 } });
        }
        break;
      case "story/signature-created":
        update({ signedAt: clock.minutes });
        break;
      case "mission/started": {
        const ticket = game.missions[event.mission]?.ticket;
        if (ticket) {
          notify(`New ticket: ${ticket.number}`, ticket.subject, "tickets");
        }
        break;
      }
      case "mission/closed-early":
        update({ closedAt: { ...closedAt, [event.mission]: clock.minutes } });
        break;
      case "mission/ticket-closed": {
        const wasClosed = closedAt[event.mission] !== undefined; // Before the merge
        update({ closedAt: { [event.mission]: clock.minutes, ...closedAt } });
        if (computer.openTool !== "tickets" || player.view !== "monitor") { // PC-11: it closed by itself.
          const number = game.missions[event.mission]?.ticket.number;
          notify(`${number} ${wasClosed ? "stays" : "is"} closed`, "The test site has your fix.", "tickets");
        }
        break;
      }
      case "mission/needs-work":
        if (event.reopened) {
          const { [event.mission]: _closed, ...others } = closedAt;
          update({ closedAt: others });
          notify(`${game.missions[event.mission]?.ticket.number} is open again`, REOPENED[event.because], "tickets");
        }
        break;
      case "chat/message-received":
        if (computer.openTool !== "chat" || player.view !== "monitor" || isComputerDown(game.getState())) {
          notify(PEOPLE[event.from].name, event.text, "chat");
        }
        break;
      case "pull-request/commented": {
        const address = `${REQUESTS_SITE}/pulls/${event.number}`;
        if (computer.openTool !== "browser" || computer.browserAddress !== address || player.view !== "monitor") {
          notify(`Pull request #${event.number}`, `${PEOPLE[event.from].name} ${event.approves ? "approved it" : event.asksForChange ? "asks for a change" : "wrote a comment"}.`, "browser", address);
        }
        break;
      }
      case "build-mule/finished":
        building.delete("build-mule");
        if (event.outcome !== "passed") {
          notify("Build Mule", `The build${event.branch ? ` of ${event.branch}` : ""} failed: ${failures[event.outcome]}.`, "build-mule");
        } else if (event.branch) {
          notify("Build Mule", `The build of ${event.branch} passed.`, "build-mule");
        } else {
          notify("Build Mule", "The build passed, and it is on the test site now.", "build-mule");
        }
        break;
    }
  }

  game.listen(hear);
}
