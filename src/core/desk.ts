import { cosmetics, type DeskAction, type DeskState } from "../shared/desk.ts";
import { trays, validSequence } from "../shared/printer.ts";
import type { GameState } from "../shared/state.ts";
import type { GameEvent } from "../shared/events.ts";
import { STAGES } from "../shared/story.ts";

export function atDesk(state: GameState, a: DeskAction): GameState | null {
  const { desk: d, story, people, clock } = state;
  const update = (changes: Partial<DeskState>): GameState => ({ ...state, desk: { ...d, ...changes } });
  if (clock.paused) return null;
  if (a.type === "pass") return story.stage === "signature" ? update({ passDraft: a.draft }) : null;
  if (a.type === "apply")
    return story.stage === "signature" && d.passDraft
      ? update({ look: cosmetics({ ...d, look: d.passDraft }).look, passDraft: null, remember: a.remember })
      : null;
  if (!STAGES[story.stage].free || people.visitor?.arrived) return null;
  switch (a.type) {
    case "view":
      if (state.player.holding || state.player.place === "outside") return null;
      if (state.player.place !== "desk" && a.section && a.section !== "printer" && a.section !== "board") return null;
      return update({ section: a.section });
    case "focus":
      return !a.id || state.missions[a.id].status === "open" ? update({ focus: a.id }) : null;
    case "pin":
    case "draft": {
      if (state.missions[a.id].status === "waiting" || a.text.length > 400) return null;
      const drafts = { ...d.drafts, [a.id]: a.text };
      if (a.type === "draft") return update({ drafts });
      if (a.text.includes("\n") || a.text.includes("\r")) return null;
      delete drafts[a.id];
      const pins = { ...d.pins };
      if (a.text.trim()) pins[a.id] = a.text;
      else delete pins[a.id];
      return update({ pins, drafts });
    }
    case "forget":
      return update({ remember: false });
    case "decorate":
      return update({ decor: cosmetics({ ...d, decor: a.decor }).decor, unpacked: true });
    case "print":
      return d.strip === "absent" ? update({ strip: "tray", due: story.stage === "work" ? clock.minutes + 10 : null }) : null;
    case "collect":
      return d.strip === "tray" ? update({ strip: state.player.place === "desk" ? "mounted" : "carrying", due: null }) : null;
    case "inspect":
      return d.lost === "printer" ? update({ lost: "read" }) : null;
    case "counter":
      return d.lost === "read" ? update({ lost: "counter" }) : null;
    case "return":
      return d.lost === "read" &&
        story.stage === "work" &&
        people.whereabouts.gwen.place === "own-desk" &&
        people.whereabouts.gwen.arrivesAt <= clock.minutes
        ? update({ lost: "gwen" })
        : null;
    case "practice":
      return d.practice && validSequence(a.jobs) ? update({ jobs: a.jobs }) : null;
    case "example":
      return d.practice && trays(d.jobs).mismatch >= 0 ? update({ example: d.jobs }) : null;
  }
}

// The story owns the clock and the shift. Office actions never advance either.
export function followDesk(state: GameState, event: GameEvent): GameState {
  const d = state.desk;
  let change: Partial<DeskState> | undefined;
  if (event.type === "clock/minute-passed" && state.story.stage === "work") {
    if (d.strip === "tray" && d.due !== null && event.minutes >= d.due) change = { strip: "mounted", due: null };
    const gwen = state.people.whereabouts.gwen;
    if (
      d.lost !== "gwen" &&
      event.minutes >= (d.lost === "counter" ? 12 : 14) * 60 &&
      gwen.place === "own-desk" &&
      event.minutes >= gwen.arrivesAt
    )
      change = { ...change, lost: "gwen" };
  }
  if (event.type === "mission/ticket-closed" && d.focus === event.mission) change = { focus: null };
  if (event.type === "story/stayed-late") change = { crossed: d.strip === "mounted", due: null };
  if (event.type === "story/left-office") change = { strip: d.strip === "absent" ? "absent" : "mounted", due: null };
  if (event.type === "player/moved-to" && event.place === "desk" && d.strip === "carrying") change = { strip: "mounted", due: null };
  if (
    d.section &&
    ["story/stage-entered", "visit/arrived", "player/picked-up", "player/moved-to", "player/looked-at", "computer/crashed"].includes(
      event.type,
    )
  )
    change = { ...change, section: null };
  return change ? { ...state, desk: { ...d, ...change } } : state;
}
