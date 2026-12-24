// What the computer does while nobody looks at it: it keeps track of windows, the browser's history and notices.

import type { ToolId } from "../shared/computer.ts";
import type { GameEvent } from "../shared/events.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { PEOPLE } from "../shared/people.ts";
import type { ComputerState } from "./state.ts";

/** In story minutes: 0.8 is about eight seconds. */
const NOTICE_STAYS = 0.8;
const MOST_NOTICES = 3;
const LONGEST_HISTORY = 50;

const failures = {
  "tests failed": "a test failed",
  "did not compile": "the code does not compile",
  "stopped": "the code ran for too long",
};

export function startComputer(game: Game, own: OwnData<ComputerState>): void {
  const update = (change: Partial<ComputerState>) => own.setState({ ...own.getState(), ...change });

  function notify(title: string, text: string, tool: ToolId): void {
    const { notices } = own.getState();
    const until = game.getState().clock.minutes + NOTICE_STAYS;
    const id = (notices.at(-1)?.id ?? 0) + 1;
    update({ notices: [...notices, { id, title, text, tool, until }].slice(-MOST_NOTICES) });
  }

  function hear(event: GameEvent): void {
    const { clock, computer, player } = game.getState();
    const { windows, browser, closedAt } = own.getState();
    switch (event.type) {
      case "computer/tool-opened":
        update({ windows: [...windows.filter((tool) => tool !== event.tool), event.tool] });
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
      case "mission/ticket-closed":
        update({ closedAt: { ...closedAt, [event.mission]: clock.minutes } });
        break;
      case "chat/message-received":
        if (computer.openTool !== "chat" || player.view !== "monitor") {
          notify(PEOPLE[event.from].name, event.text, "chat");
        }
        break;
      case "build-mule/finished":
        if (event.outcome === "passed") {
          notify("Build Mule", "The build passed, and it is on the test site now.", "build-mule");
        } else {
          notify("Build Mule", `The build failed: ${failures[event.outcome]}.`, "build-mule");
        }
        break;
    }
  }

  game.listen(hear);
}

/** Closes the front window, and brings the one behind it to the front. */
export function closeWindow(game: Game, own: OwnData<ComputerState>, tool: ToolId): void {
  const windows = own.getState().windows.filter((other) => other !== tool);
  own.setState({ ...own.getState(), windows });
  if (game.getState().computer.openTool === tool) {
    game.send({ type: "computer/tool-closed" });
    const next = windows.at(-1);
    if (next) {
      game.send({ type: "computer/tool-opened", tool: next });
    }
  }
}
